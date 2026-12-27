import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, type ClientConfig } from "pg";
import { PgBoss } from "pg-boss";
import bossPackage from "pg-boss/package.json" with { type: "json" };
import type { DbConnection } from "./db/client.js";
import {
  grantRights,
  hashPasswords,
  setPasswords,
  setUpUsers,
  userNames,
  type UserPasswords,
} from "./db/roles.js";
import { jobs } from "./jobs.js";
import {
  type Config,
  loadConfig,
  loadMigrationPasswords,
} from "./platform/config.js";
import { createLogger } from "./platform/logger.js";
import { createQueues } from "./platform/queue.js";

/** Any number, as long as nothing else locks the same one. */
const MIGRATION_LOCK = 20_261_224;

/** Long enough to build an index on any table we expect. */
const QUEUE_WORK_DEADLINE_MS = 10 * 60_000;

const defaultMigrationsFolder = join(import.meta.dirname, "db/migrations");

/**
 * Brings the database up to date: users, tables, job queue, rights, then
 * passwords. Safe to run again, also after it failed halfway.
 */
export async function runMigrations(
  admin: DbConnection,
  passwords: UserPasswords,
): Promise<void> {
  const hashes = hashPasswords(passwords);
  // palimpsa_migrate can create functions in `public`. Without this, the admin
  // could run one of those instead of PostgreSQL's own.
  const safeAdmin = { ...admin, options: "-c search_path=pg_catalog" };
  await withClient(safeAdmin, async (client) => {
    // A second run waits here until the first one disconnects.
    await client.query("SET lock_timeout = '15min'");
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK]);
    await setUpUsers(client);
    const { migrate: ownerHash, ...serviceHashes } = hashes;
    await setPasswords(client, { migrate: ownerHash });

    const owner = {
      ...admin,
      user: userNames.migrate,
      password: passwords.migrate,
    };
    await withClient(owner, (owned) => migrateTables(owned));
    await setUpQueue(owner);
    await withClient(owner, grantRights);

    // Last, because the services that run now still use the old passwords. This
    // also fails if this connection, and with it the lock, was lost on the way.
    await setPasswords(client, serviceHashes);
  });
}

/** `migrationsFolder` is only given in tests. */
export async function migrateTables(
  client: Client,
  migrationsFolder = defaultMigrationsFolder,
): Promise<void> {
  await refuseSkippedMigrations(client, migrationsFolder);
  // While a migration waits for a table, everyone else waits behind it.
  await client.query("SET lock_timeout = '5s'");
  // PostgreSQL lets everyone run a new function, and `grantRights` is too late
  // if the run fails first. pg-boss's functions stay open while it's upgraded,
  // because the services that run now use them.
  await client.query(
    "ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC",
  );
  await migrate(drizzle(client), { migrationsFolder });
  await client.query(
    "ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC",
  );
}

/**
 * Drizzle skips a migration that's older than the newest one it ran, without an
 * error. This stops before anything changes. It's fine if the database has
 * migrations that aren't in the folder: after a rollback, it's ahead.
 */
async function refuseSkippedMigrations(
  client: Client,
  migrationsFolder: string,
): Promise<void> {
  const table = "drizzle.__drizzle_migrations";
  const { rows: found } = await client.query(
    "SELECT WHERE to_regclass($1) IS NOT NULL",
    [table],
  );
  if (found.length === 0) return;

  const { rows } = await client.query<{ created_at: string }>(
    `SELECT created_at FROM ${table}`,
  );
  const applied = new Set(rows.map((row) => Number(row.created_at)));
  const newest = Math.max(...applied);
  const journal = JSON.parse(
    readFileSync(join(migrationsFolder, "meta/_journal.json"), "utf8"),
  ) as { entries: { tag: string; when: number }[] };
  const skipped = journal.entries
    .filter(({ when }) => when < newest && !applied.has(when))
    .map(({ tag }) => tag);
  if (skipped.length > 0) {
    throw new Error(
      `Can't run these, because a later migration ran first: ${skipped.join(", ")}`,
    );
  }
}

/** Installs or upgrades pg-boss, and creates the queues. The services start it with `migrate: false`. */
async function setUpQueue(connection: DbConnection): Promise<void> {
  const errors: Error[] = [];
  const boss = new PgBoss({
    ...connection,
    migrate: true,
    supervise: false,
    schedule: false,
  });
  boss.on("error", (error) => errors.push(error));
  await boss.start();
  try {
    await createQueues(boss, jobs);
    // An upgrade can leave slow work, such as building an index, for later.
    // No service has the rights to do it, so wait for it here.
    const deadline = Date.now() + QUEUE_WORK_DEADLINE_MS;
    while (errors.length === 0 && (await hasOpenWork(boss))) {
      if (Date.now() > deadline) {
        throw new Error("pg-boss didn't finish the work in pgboss.bam in time");
      }
      await delay(200);
    }
  } finally {
    await boss.stop();
  }
  if (errors[0] !== undefined) throw errors[0];
}

async function hasOpenWork(boss: PgBoss): Promise<boolean> {
  const entries = await boss.getBamEntries({ limit: 100_000 });
  // After a rollback, there can be work that only the newer pg-boss can do.
  const ours = entries.filter(
    ({ version }) => version <= bossPackage.pgboss.schema,
  );
  // pg-boss never tries these again. It means someone else wrote to the table.
  const refused = ours.find(({ status }) => status === "rejected");
  if (refused !== undefined) {
    throw new Error(
      `pg-boss refused to run "${refused.name}" in pgboss.bam: ${refused.error ?? ""}`,
    );
  }
  // A failed command counts too, because pg-boss tries it again.
  return ours.some(({ status }) => status !== "completed");
}

async function withClient(
  connection: ClientConfig,
  run: (client: Client) => Promise<void>,
): Promise<void> {
  const client = new Client(connection);
  // Without a listener, a connection lost while it's idle would end the process
  // before the error is logged. The next query on it fails.
  client.on("error", () => undefined);
  await client.connect();
  try {
    await run(client);
  } finally {
    await client.end();
  }
}

/** The admin exists before the first run: the PostgreSQL image creates it. */
function adminConnection(config: Config, password: string): DbConnection {
  if (config.DATABASE_HOST === undefined) {
    throw new Error("Invalid configuration. Missing: DATABASE_HOST");
  }
  return {
    host: config.DATABASE_HOST,
    port: config.DATABASE_PORT,
    database: config.DATABASE_NAME,
    user: "postgres",
    password,
  };
}

if (import.meta.main) {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  try {
    const { admin, users } = loadMigrationPasswords(process.env);
    await runMigrations(adminConnection(config, admin), users);
    logger.info("migrations are done");
  } catch (error) {
    logger.error(error, "migrations failed");
    process.exitCode = 1;
  }
}
