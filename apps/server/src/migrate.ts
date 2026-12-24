import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { PgBoss } from "pg-boss";
import type { DbConnection } from "./db/client.js";
import {
  grantRights,
  setUpUsers,
  userNames,
  type UserPasswords,
} from "./db/roles.js";
import {
  type Config,
  loadConfig,
  loadMigrationPasswords,
} from "./platform/config.js";
import { createLogger } from "./platform/logger.js";

/** Long enough to build an index on any table we expect. */
const QUEUE_WORK_DEADLINE_MS = 10 * 60_000;

const migrationsFolder = join(import.meta.dirname, "db/migrations");

/**
 * Brings the database up to date: users, tables, job queue, then rights. Safe
 * to run again, also after it failed halfway.
 */
export async function runMigrations(
  admin: DbConnection,
  passwords: UserPasswords,
): Promise<void> {
  await withClient(admin, (client) => setUpUsers(client, passwords));

  const owner = {
    ...admin,
    user: userNames.migrate,
    password: passwords.migrate,
  };
  await withClient(owner, (client) =>
    migrate(drizzle(client), { migrationsFolder }),
  );
  await setUpQueue(owner);
  await withClient(owner, grantRights);
}

/** Installs or upgrades pg-boss. The services start it with `migrate: false`. */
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
  const summary = await boss.getBamStatus();
  // A failed command counts too, because pg-boss tries it again.
  return summary.some(({ status }) => status !== "completed");
}

async function withClient(
  connection: DbConnection,
  run: (client: Client) => Promise<void>,
): Promise<void> {
  const client = new Client(connection);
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
