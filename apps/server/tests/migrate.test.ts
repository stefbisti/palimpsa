import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { migrateTables, runMigrations } from "../src/migrate.js";
import {
  queryAs,
  startPostgres,
  START_TIMEOUT_MS,
  testPasswords,
} from "./helpers/database.js";

let postgres: Awaited<ReturnType<typeof startPostgres>>;
const folder = mkdtempSync(join(tmpdir(), "palimpsa-migrate-"));

beforeAll(async () => {
  // This extension keeps the text of every statement, once it's created.
  postgres = await startPostgres([
    "-c",
    "shared_preload_libraries=pg_stat_statements",
  ]);
  await runMigrations(postgres.connectionFor("postgres"), testPasswords);
}, START_TIMEOUT_MS);
afterAll(async () => {
  rmSync(folder, { recursive: true });
  await postgres.stop();
});

/** Every table, function, user and grant, as SQL. */
async function describeDatabase(): Promise<string> {
  const schema = await postgres.exec([
    "pg_dump",
    "--username=postgres",
    "--schema-only",
    "--restrict-key=test",
    "palimpsa",
  ]);
  const users = await postgres.exec([
    "pg_dumpall",
    "--username=postgres",
    "--globals-only",
    "--no-role-passwords",
    "--restrict-key=test",
  ]);
  return schema + users;
}

test("running migrations twice changes nothing", async () => {
  const admin = postgres.connectionFor("postgres");
  const applied = "SELECT * FROM drizzle.__drizzle_migrations";
  await queryAs(admin, `INSERT INTO setting VALUES ('kept', '"yes"')`);
  const before = await describeDatabase();
  const migrationsBefore = await queryAs(admin, applied);
  expect(before).toContain("CREATE TABLE public.backup_run");
  expect(migrationsBefore).not.toHaveLength(0);

  await runMigrations(admin, testPasswords);

  expect(await describeDatabase()).toBe(before);
  expect(await queryAs(admin, applied)).toEqual(migrationsBefore);
  expect(
    await queryAs(admin, "SELECT value FROM setting WHERE key = 'kept'"),
  ).toEqual([{ value: "yes" }]);
});

test("a second run takes back rights that aren't in roles.ts", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(admin, "GRANT ALL ON setting TO palimpsa_collab");
  await runMigrations(admin, testPasswords);
  await expect(
    queryAs(postgres.connectionFor("palimpsa_collab"), "DELETE FROM setting"),
  ).rejects.toMatchObject({ code: "42501" });
});

test("a second run takes back rights on sequences and functions", async () => {
  const admin = postgres.connectionFor("postgres");
  const migrate = postgres.connectionFor("palimpsa_migrate");
  await queryAs(
    migrate,
    `GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO palimpsa_collab;
     GRANT ALL ON ALL FUNCTIONS IN SCHEMA pgboss TO palimpsa_collab;`,
  );
  await runMigrations(admin, testPasswords);
  const described = await describeDatabase();
  expect(described).not.toMatch(/ON (SEQUENCE|FUNCTION) .* TO palimpsa_collab/);
});

test("a second run changes the passwords", async () => {
  const admin = postgres.connectionFor("postgres");
  const collab = postgres.connectionFor("palimpsa_collab");
  await runMigrations(admin, { ...testPasswords, collab: "rotated" });
  try {
    await expect(queryAs(collab, "SELECT 1")).rejects.toMatchObject({
      code: "28P01",
    });
    await queryAs({ ...collab, password: "rotated" }, "SELECT 1");
  } finally {
    await runMigrations(admin, testPasswords);
  }
});

/** A migrations folder where each migration creates a table of that name. */
function migrationsFolder(...names: string[]): string {
  const path = mkdtempSync(join(folder, "migrations-"));
  // Its place in the alphabet is its date.
  const entries = names.map((tag) => ({ tag, when: tag.charCodeAt(0) }));
  for (const { tag } of entries) {
    writeFileSync(join(path, `${tag}.sql`), `CREATE TABLE ${tag} (id int)`);
  }
  mkdirSync(join(path, "meta"));
  writeFileSync(join(path, "meta/_journal.json"), JSON.stringify({ entries }));
  return path;
}

async function withEmptyDatabase(use: (client: Client) => Promise<void>) {
  const admin = postgres.connectionFor("postgres");
  await queryAs(admin, "CREATE DATABASE other");
  const client = new Client({ ...admin, database: "other" });
  await client.connect();
  try {
    await use(client);
  } finally {
    await client.end();
    await queryAs(admin, "DROP DATABASE other");
  }
}

// Happens when a hotfix with a later migration reached production first.
test("refuses to skip a migration, before changing anything", async () => {
  await withEmptyDatabase(async (client) => {
    await migrateTables(client, migrationsFolder("b"));
    await expect(
      migrateTables(client, migrationsFolder("a", "b", "c")),
    ).rejects.toThrow(/ran first: a$/);
    const { rows } = await client.query("SELECT to_regclass('c') AS c");
    expect(rows).toEqual([{ c: null }]);
  });
});

test("an older version runs against a newer database", async () => {
  await withEmptyDatabase(async (client) => {
    await migrateTables(client, migrationsFolder("a", "b"));
    await migrateTables(client, migrationsFolder("a"));
  });
});

test("two runs at once both succeed", async () => {
  const admin = postgres.connectionFor("postgres");
  await Promise.all([
    runMigrations(admin, testPasswords),
    runMigrations(admin, testPasswords),
  ]);
});

test("fails when it loses the connection that holds the lock", async () => {
  const admin = postgres.connectionFor("postgres");
  const run = expect(runMigrations(admin, testPasswords)).rejects.toThrow();
  await vi.waitFor(
    async () => {
      const killed = await queryAs(
        admin,
        `SELECT pg_terminate_backend(pid) FROM pg_locks
         WHERE locktype = 'advisory' AND objid = 20261224 AND granted
           AND EXISTS (SELECT FROM pg_stat_activity
             WHERE usename = 'palimpsa_migrate')`,
      );
      expect(killed).toHaveLength(1);
    },
    { interval: 1 },
  );
  await run;
});

test("the admin never runs a function that palimpsa_migrate made", async () => {
  const admin = postgres.connectionFor("postgres");
  const migrate = postgres.connectionFor("palimpsa_migrate");
  await queryAs(
    migrate,
    `CREATE FUNCTION public.format(text, VARIADIC text[]) RETURNS text
     LANGUAGE plpgsql AS $$ BEGIN RAISE 'hijacked'; END $$`,
  );
  try {
    await runMigrations(admin, testPasswords);
  } finally {
    await queryAs(migrate, "DROP FUNCTION public.format(text, text[])");
  }
});

// pg-boss refuses commands it doesn't know, and reports a failed index build in
// the same way. It only looks at versions that have commands, so try them all.
test("fails when pg-boss can't finish its background work", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(admin, "UPDATE pgboss.version SET bam_on = NULL");
  await queryAs(
    admin,
    `INSERT INTO pgboss.bam (name, version, table_name, command)
     SELECT 'unknown', n, 'job', 'SELECT 1'
     FROM generate_series(1, (SELECT version FROM pgboss.version)) AS n`,
  );
  try {
    await expect(runMigrations(admin, testPasswords)).rejects.toThrow(
      "does not match a pg-boss migration",
    );
    // pg-boss never tries a refused command again, so don't wait for it.
    await expect(runMigrations(admin, testPasswords)).rejects.toThrow(
      "pg-boss refused",
    );
  } finally {
    await queryAs(admin, "DELETE FROM pgboss.bam");
  }
});

// The old version keeps running after a failed deploy, with its old password.
test("a failed run leaves the services' passwords alone", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(
    admin,
    `INSERT INTO pgboss.bam (name, version, table_name, command, status)
     SELECT 'refused', version, 'job', '', 'rejected' FROM pgboss.version`,
  );
  try {
    await expect(
      runMigrations(admin, { ...testPasswords, app: "rotated" }),
    ).rejects.toThrow("pg-boss refused");
  } finally {
    await queryAs(admin, "DELETE FROM pgboss.bam");
  }
  await queryAs(postgres.connectionFor("palimpsa_app"), "SELECT 1");
});

test("works with an extension that the admin installed", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(admin, "CREATE EXTENSION pg_stat_statements SCHEMA public");
  try {
    await runMigrations(admin, testPasswords);
  } finally {
    await queryAs(admin, "DROP EXTENSION pg_stat_statements");
  }
});

test("a new function is closed to every service", async () => {
  const migrate = postgres.connectionFor("palimpsa_migrate");
  await queryAs(
    migrate,
    `CREATE FUNCTION public.peek() RETURNS bigint LANGUAGE sql SECURITY DEFINER
     AS 'SELECT count(*) FROM public.backup_run'`,
  );
  try {
    await runMigrations(postgres.connectionFor("postgres"), testPasswords);
    await expect(
      queryAs(postgres.connectionFor("palimpsa_collab"), "SELECT peek()"),
    ).rejects.toMatchObject({ code: "42501" });
  } finally {
    await queryAs(migrate, "DROP FUNCTION public.peek()");
  }
});

// `grantRights` runs at the end, and a run can fail before that.
test("a migration's function starts out closed", async () => {
  await withEmptyDatabase(async (client) => {
    const folder = migrationsFolder("a");
    writeFileSync(
      join(folder, "a.sql"),
      "CREATE FUNCTION a() RETURNS int LANGUAGE sql AS 'SELECT 1'",
    );
    await migrateTables(client, folder);
    // Like one that a pg-boss upgrade replaces: running services still use it.
    await client.query(
      "CREATE FUNCTION later() RETURNS int LANGUAGE sql AS 'SELECT 1'",
    );
    const { rows } = await client.query(
      `SELECT has_function_privilege('palimpsa_app', 'a()', 'EXECUTE') AS a,
         has_function_privilege('palimpsa_app', 'later()', 'EXECUTE') AS later`,
    );
    expect(rows).toEqual([{ a: false, later: true }]);
  });
});

// Waiting longer would block everyone who uses the table.
test("gives up on a table that stays locked", async () => {
  await withEmptyDatabase(async (client) => {
    await migrateTables(client, migrationsFolder("a"));
    const other = new Client({
      ...postgres.connectionFor("postgres"),
      database: "other",
    });
    await other.connect();
    try {
      await other.query("BEGIN; SELECT * FROM a");
      const folder = migrationsFolder("a", "b");
      writeFileSync(join(folder, "b.sql"), "ALTER TABLE a ADD COLUMN b int");
      await expect(migrateTables(client, folder)).rejects.toMatchObject({
        cause: { code: "55P03" },
      });
    } finally {
      await other.end();
    }
  });
}, 10_000);

// After a rollback, pg-boss leaves the work of its newer version alone.
test("doesn't wait for work that only a newer pg-boss can do", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(
    admin,
    `INSERT INTO pgboss.bam (name, version, table_name, command)
     SELECT 'newer', version + 1, 'job', 'SELECT 1' FROM pgboss.version`,
  );
  try {
    await runMigrations(admin, testPasswords);
  } finally {
    await queryAs(admin, "DELETE FROM pgboss.bam");
  }
});

async function runEntryPoint(changes: NodeJS.ProcessEnv) {
  const { host, port, database, password } = postgres.connectionFor("postgres");
  const secretFile = join(folder, "app-password");
  writeFileSync(secretFile, `${testPasswords.app}\n`);
  const child = spawn(
    process.execPath,
    ["--import", "tsx", join(import.meta.dirname, "../src/migrate.ts")],
    {
      cwd: import.meta.dirname,
      env: {
        ...process.env,
        DATABASE_HOST: host,
        DATABASE_PORT: String(port),
        DATABASE_NAME: database,
        DATABASE_ADMIN_PASSWORD: password,
        DB_APP_PASSWORD_FILE: secretFile,
        DB_COLLAB_PASSWORD: testPasswords.collab,
        DB_WORKER_PASSWORD: testPasswords.worker,
        DB_MIGRATE_PASSWORD: testPasswords.migrate,
        ...changes,
      },
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => (output += String(chunk)));
  child.stderr.on("data", (chunk) => (output += String(chunk)));
  const [exitCode] = (await once(child, "close")) as [number | null];
  return { exitCode, output };
}

test("migrate.ts runs on its own and exits with 0", async () => {
  const { exitCode, output } = await runEntryPoint({});
  expect(output).toContain("migrations are done");
  expect(exitCode).toBe(0);
}, 30_000);

test("migrate.ts exits with 1 when it fails, without printing a password", async () => {
  const { exitCode, output } = await runEntryPoint({
    DATABASE_ADMIN_PASSWORD: "SECRET123",
  });
  expect(output).toContain("migrations failed");
  expect(output).not.toContain("SECRET123");
  expect(exitCode).toBe(1);
}, 30_000);

test("PostgreSQL never sees a password, whatever it records", async () => {
  const admin = postgres.connectionFor("postgres");
  await queryAs(admin, "CREATE EXTENSION pg_stat_statements");
  await queryAs(admin, "ALTER SYSTEM SET log_statement = 'all'");
  await queryAs(admin, "SELECT pg_reload_conf()");
  try {
    await runMigrations(admin, {
      ...testPasswords,
      migrate: "SECRET123",
      collab: "SECRET123",
    });
    const statements = JSON.stringify(
      await queryAs(admin, "SELECT query FROM pg_stat_statements"),
    );
    await queryAs(admin, "SELECT 'end of the test'");
    const log = await postgres.logUntil("end of the test");
    for (const text of [statements, log]) {
      expect(text).toContain("ALTER ROLE palimpsa_collab PASSWORD");
      expect(text).not.toContain("SECRET123");
    }
  } finally {
    await queryAs(admin, "ALTER SYSTEM RESET ALL");
    await queryAs(admin, "SELECT pg_reload_conf()");
    await queryAs(admin, "DROP EXTENSION pg_stat_statements");
    await runMigrations(admin, testPasswords);
  }
});

test.each(["", "pässword", "two\nlines"])(
  "refuses %j as a password, before changing anything",
  async (password) => {
    const admin = postgres.connectionFor("postgres");
    await expect(
      runMigrations(admin, {
        ...testPasswords,
        migrate: "rotated",
        worker: password,
      }),
    ).rejects.toThrow("The password of palimpsa_worker");
    await queryAs(postgres.connectionFor("palimpsa_migrate"), "SELECT 1");
  },
);
