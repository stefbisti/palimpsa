import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";

const services = ["palimpsa_app", "palimpsa_collab", "palimpsa_worker"];
const users = [...services, "palimpsa_migrate"];
const denied = { code: "42501" };

let database: Awaited<ReturnType<typeof startTestDatabase>>;

const as = (user: string, sql: string) =>
  queryAs(database.connectionFor(user), sql);

/** Runs pg-boss as one user, and returns every error and warning it reported. */
async function withBoss(
  user: string,
  options: { migrate: boolean; supervise: boolean; schedule: boolean },
  use: (boss: PgBoss) => Promise<void>,
): Promise<unknown[]> {
  const problems: unknown[] = [];
  const boss = new PgBoss({ ...database.connectionFor(user), ...options });
  boss.on("error", (error) => problems.push(error));
  boss.on("warning", (warning) => problems.push(warning));
  await boss.start();
  try {
    await use(boss);
  } finally {
    await boss.stop();
  }
  return problems;
}

const sender = { migrate: false, supervise: false, schedule: false };
const runner = { migrate: false, supervise: true, schedule: true };

beforeAll(async () => {
  database = await startTestDatabase();
  await withBoss(
    "palimpsa_migrate",
    { migrate: true, supervise: false, schedule: false },
    (boss) => boss.createQueue("test"),
  );
  await as("postgres", "INSERT INTO backup_run (kind) VALUES ('full')");
}, START_TIMEOUT_MS);
afterAll(async () => {
  await database.stop();
});

describe("every user", () => {
  test("none is a superuser, can create roles or can create databases", async () => {
    const rows = await as(
      "postgres",
      `SELECT rolname FROM pg_roles
       WHERE rolname LIKE 'palimpsa%' AND NOT (rolsuper OR rolcreaterole
         OR rolcreatedb OR rolreplication OR rolbypassrls)
       ORDER BY rolname`,
    );
    expect(rows.map((row) => row.rolname)).toEqual(users.toSorted());
  });

  test.each(services)("%s can't create a table or a schema", async (user) => {
    for (const sql of [
      "CREATE TABLE mine (id int)",
      "CREATE TEMPORARY TABLE mine (id int)",
      "CREATE SCHEMA mine",
    ]) {
      await expect(as(user, sql), sql).rejects.toMatchObject(denied);
    }
  });

  test("a user without rights can't even connect", async () => {
    await as("postgres", "CREATE ROLE stranger LOGIN PASSWORD 'x'");
    const stranger = {
      ...database.connectionFor("postgres"),
      user: "stranger",
      password: "x",
    };
    await expect(queryAs(stranger, "SELECT 1")).rejects.toMatchObject(denied);
  });

  test.each(services)(
    "%s can't read the record of migrations",
    async (user) => {
      await expect(
        as(user, "SELECT * FROM drizzle.__drizzle_migrations"),
      ).rejects.toMatchObject(denied);
    },
  );

  test.each(["postgres", "template1"])(
    "none can connect to the database %s",
    async (name) => {
      for (const user of users) {
        const connection = { ...database.connectionFor(user), database: name };
        await expect(
          queryAs(connection, "SELECT 1"),
          user,
        ).rejects.toMatchObject(denied);
      }
    },
  );
});

describe("palimpsa_app", () => {
  test("can read and write `setting`", async () => {
    await as("palimpsa_app", `INSERT INTO setting VALUES ('a', 'true')`);
    await as("palimpsa_app", `UPDATE setting SET value = 'false'`);
    expect(
      await as("palimpsa_app", "SELECT value FROM setting WHERE key = 'a'"),
    ).toEqual([{ value: false }]);
    await as("palimpsa_app", "DELETE FROM setting WHERE key = 'a'");
  });

  test("can add a pg-boss job", async () => {
    let id: string | null = null;
    const problems = await withBoss("palimpsa_app", sender, async (boss) => {
      id = await boss.send("test", { hello: "app" });
    });
    expect(id).toEqual(expect.any(String));
    expect(problems).toEqual([]);
  });

  test.each([
    "CREATE TABLE pgboss.mine (id int)",
    "ALTER TABLE pgboss.job ADD COLUMN mine int",
    "DROP TABLE pgboss.warning",
    "UPDATE pgboss.version SET version = 1",
    "SELECT pgboss.create_queue('mine', '{}')",
  ])("can't change the pg-boss schema: %s", async (sql) => {
    await expect(as("palimpsa_app", sql)).rejects.toMatchObject(denied);
  });

  // Whoever writes to `bam` can run commands as the user who migrates.
  test.each([
    `INSERT INTO pgboss.bam (name, version, table_name, command)
     VALUES ('x', 1, 'job', 'SELECT 1')`,
    "UPDATE pgboss.bam SET command = 'SELECT 1'",
    "UPDATE pgboss.job_common SET data = NULL",
    "DELETE FROM pgboss.job_common",
    "UPDATE pgboss.queue SET retry_limit = 0",
    "SELECT * FROM backup_run",
  ])("can't do anything else: %s", async (sql) => {
    await expect(as("palimpsa_app", sql)).rejects.toMatchObject(denied);
  });
});

describe("palimpsa_collab", () => {
  test("can read `setting`", async () => {
    await as("palimpsa_collab", "SELECT * FROM setting");
  });

  test.each([
    `INSERT INTO setting VALUES ('b', 'true')`,
    `UPDATE setting SET value = 'true'`,
    "DELETE FROM setting",
    "SELECT * FROM backup_run",
    "SELECT * FROM pgboss.job",
  ])("can't do anything else: %s", async (sql) => {
    await expect(as("palimpsa_collab", sql)).rejects.toMatchObject(denied);
  });
});

describe("palimpsa_worker", () => {
  test("can read `backup_run`", async () => {
    expect(await as("palimpsa_worker", "SELECT kind FROM backup_run")).toEqual([
      { kind: "full" },
    ]);
  });

  test.each([
    "INSERT INTO backup_run (kind) VALUES ('full')",
    "DELETE FROM backup_run",
    `INSERT INTO setting VALUES ('c', 'true')`,
    `UPDATE setting SET value = 'true'`,
    "DELETE FROM setting",
  ])("can't write to the app's tables: %s", async (sql) => {
    await expect(as("palimpsa_worker", sql)).rejects.toMatchObject(denied);
  });

  test("can see which WAL files wait for a backup, and nobody else can", async () => {
    const sql = "SELECT name FROM pg_ls_archive_statusdir()";
    await as("palimpsa_worker", sql);
    for (const user of users.filter((name) => name !== "palimpsa_worker")) {
      await expect(as(user, sql), user).rejects.toMatchObject(denied);
    }
  });

  test("can run a pg-boss job and look after the queues", async () => {
    const handled: unknown[] = [];
    const problems = await withBoss("palimpsa_worker", runner, async (boss) => {
      await boss.work("test", { pollingIntervalSeconds: 0.5 }, async (jobs) => {
        handled.push(...jobs.map((job) => job.data));
      });
      await boss.send("test", { hello: "worker" });
      await vi.waitFor(
        () => {
          expect(handled).toContainEqual({ hello: "worker" });
        },
        { timeout: 5_000 },
      );
      await boss.schedule("test", "0 0 * * *");
      await boss.supervise();
    });
    expect(problems).toEqual([]);
  }, 20_000);

  // pg-boss runs what's in `bam` as the user who migrates.
  test.each([
    `INSERT INTO pgboss.bam (name, version, table_name, command)
     VALUES ('x', 1, 'job', 'SELECT 1')`,
    "UPDATE pgboss.bam SET command = 'SELECT 1'",
    "UPDATE pgboss.version SET version = 1",
    "ALTER TABLE pgboss.job ADD COLUMN mine int",
  ])("can't change the pg-boss schema: %s", async (sql) => {
    await expect(as("palimpsa_worker", sql)).rejects.toMatchObject(denied);
  });
});
