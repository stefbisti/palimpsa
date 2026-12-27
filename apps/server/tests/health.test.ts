import { Client } from "pg";
import type { PgBoss } from "pg-boss";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { createDb } from "../src/db/client.js";
import {
  checkHealth,
  evaluateHealth,
  type HealthInput,
} from "../src/modules/health/index.js";
import { createBoss } from "../src/platform/queue.js";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";
import { captureLogs, testConfig } from "./helpers/server.js";

describe("evaluateHealth", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const healthy: HealthInput = {
    now,
    diskUsedPercent: { "/": 40 },
    lastBackupAt: new Date("2027-01-10T02:00:00Z"),
    oldestUnarchivedWalSeconds: null,
    oldestPendingJobSeconds: null,
    backupsExpected: true,
  };
  const codes = (change: Partial<HealthInput>) =>
    evaluateHealth({ ...healthy, ...change }).map((p) => p.code);

  test("healthy is silent", () => {
    expect(codes({})).toEqual([]);
  });
  test("exactly at every limit is still healthy", () => {
    expect(
      codes({
        diskUsedPercent: { "/": 80 },
        lastBackupAt: new Date("2027-01-09T10:00:00Z"),
        oldestUnarchivedWalSeconds: 900,
        oldestPendingJobSeconds: 900,
      }),
    ).toEqual([]);
  });
  test("disk at 81%", () => {
    expect(codes({ diskUsedPercent: { "/": 81 } })).toEqual(["disk"]);
  });
  test("names every full disk", () => {
    const problems = evaluateHealth({
      ...healthy,
      diskUsedPercent: { "/": 81, "/fine": 10, "/data": 95.4 },
    });
    expect(problems.map((p) => p.message)).toEqual([
      expect.stringContaining("/ is 81% full"),
      expect.stringContaining("/data is 95% full"),
    ]);
  });
  test("backup 27 hours old", () => {
    expect(codes({ lastBackupAt: new Date("2027-01-09T09:00:00Z") })).toEqual([
      "backup",
    ]);
  });
  test("no backup ever", () => {
    expect(codes({ lastBackupAt: null })).toEqual(["backup"]);
  });
  test("no backups expected locally", () => {
    expect(codes({ lastBackupAt: null, backupsExpected: false })).toEqual([]);
  });
  test("WAL stuck for 16 minutes", () => {
    expect(codes({ oldestUnarchivedWalSeconds: 960 })).toEqual(["wal"]);
  });
  test("a job waiting for 16 minutes", () => {
    expect(codes({ oldestPendingJobSeconds: 960 })).toEqual(["queue"]);
  });
});

describe("the health job", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let connection: ReturnType<typeof createDb>;
  let boss: PgBoss;
  const logs = captureLogs();
  const admin = (sql: string) =>
    queryAs(database.connectionFor("postgres"), sql);

  beforeAll(async () => {
    database = await startTestDatabase();
    const worker = database.connectionFor("palimpsa_worker");
    connection = createDb(worker);
    boss = createBoss(worker, logs.logger);
    await boss.start();
  }, START_TIMEOUT_MS);
  afterAll(async () => {
    await boss.stop();
    await connection.close();
    await database.stop();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await admin("DELETE FROM pgboss.job; DELETE FROM backup_run;");
  });

  const check = (
    change: Partial<typeof testConfig> = {},
    signal = new AbortController().signal,
  ) =>
    checkHealth.handler(
      {},
      {
        db: connection.db,
        boss,
        config: {
          ...testConfig,
          ALERT_EMAILS: ["one@example.com", "two@example.com"],
          // Whatever disk the tests run on, it isn't what they are about.
          DISK_PATHS: [],
          ...change,
        },
        logger: logs.logger,
        jobId: "00000000-0000-4000-8000-000000000000",
        signal,
      },
    );
  const emails = () =>
    admin(
      "SELECT data FROM pgboss.job WHERE name = 'send-email' ORDER BY created_on",
    );

  test("an old backup queues exactly one email across three checks in a row", async () => {
    await admin(
      `INSERT INTO backup_run (kind, finished_at)
       VALUES ('full', now() - interval '27 hours')`,
    );
    await check();
    await check();
    await check();
    expect(await emails()).toEqual([
      {
        data: {
          template: "health-alert",
          to: ["one@example.com", "two@example.com"],
          problems: [expect.stringContaining("backup")],
        },
      },
    ]);
  });

  const problems = async () =>
    (await emails()).flatMap(
      ({ data }) => (data as { problems: string[] }).problems,
    );
  const noBackup = "No database backup has ever finished.";
  const unknownBackup = "The age of the last backup can't be checked.";

  test("a problem that was gone and comes back is a new one", async () => {
    await check();
    await admin("INSERT INTO backup_run (kind) VALUES ('full')");
    await check();
    expect(await problems()).toEqual([noBackup]);
    await admin("DELETE FROM backup_run");
    await check();
    await check();
    expect(await problems()).toEqual([noBackup, noBackup]);
  });

  test("a problem that lasts is repeated after 6 hours", async () => {
    await check();
    const age = (time: string) =>
      admin(`UPDATE pgboss.job SET created_on = now() - interval '${time}'`);
    await age("5 hours 59 minutes");
    await check();
    expect(await problems()).toHaveLength(1);
    await age("6 hours 1 minute");
    await check();
    expect(await problems()).toHaveLength(2);
  });

  test("when it can't forget the solved problems, it emails and is tried again", async () => {
    await check();
    await admin("INSERT INTO backup_run (kind) VALUES ('full')");
    await admin("REVOKE UPDATE ON pgboss.job FROM palimpsa_worker");
    try {
      // A failed job is what makes pg-boss try again.
      await expect(check({ DISK_PATHS: ["/first"] })).rejects.toThrow();
    } finally {
      await admin("GRANT UPDATE ON pgboss.job TO palimpsa_worker");
    }
    const unknownDisk = "The disk at /first can't be checked.";
    expect(await problems()).toEqual([noBackup, unknownDisk]);

    await check({ DISK_PATHS: ["/first"] });
    await admin("DELETE FROM backup_run");
    await check({ DISK_PATHS: ["/first"] });
    expect(await problems()).toEqual([noBackup, unknownDisk, noBackup]);
  });

  test("a check that was given up on emails nobody", async () => {
    await expect(check({}, AbortSignal.abort())).rejects.toThrow();
    expect(await problems()).toEqual([]);
  });

  test("a second disk is a new problem", async () => {
    const quiet = { BACKUPS_EXPECTED: false };
    await check({ ...quiet, DISK_PATHS: ["/first"] });
    await check({ ...quiet, DISK_PATHS: ["/first", "/second"] });
    expect(await problems()).toEqual([
      "The disk at /first can't be checked.",
      "The disk at /second can't be checked.",
    ]);
  });

  test("a problem that can't be checked for a while isn't solved", async () => {
    await check();
    await admin("REVOKE SELECT ON backup_run FROM palimpsa_worker");
    try {
      await check();
    } finally {
      await admin("GRANT SELECT ON backup_run TO palimpsa_worker");
    }
    await check();
    expect(await problems()).toEqual([noBackup, unknownBackup]);
  });

  test("a failed check doesn't hide a real problem that follows", async () => {
    await admin("REVOKE SELECT ON backup_run FROM palimpsa_worker");
    try {
      await check();
    } finally {
      await admin("GRANT SELECT ON backup_run TO palimpsa_worker");
    }
    await check();
    expect(await problems()).toEqual([unknownBackup, noBackup]);
  });

  test("a recent incremental backup is enough, a copy of the images isn't", async () => {
    await admin("INSERT INTO backup_run (kind) VALUES ('images')");
    await check();
    expect(await emails()).toHaveLength(1);
    await admin(
      "DELETE FROM pgboss.job; INSERT INTO backup_run (kind) VALUES ('incr')",
    );
    await check();
    expect(await emails()).toEqual([]);
  });

  test("each kind of problem gets its own email", async () => {
    // Only jobs that are due count. The other one waits on purpose.
    await admin(
      `INSERT INTO pgboss.job (name, start_after) VALUES
         ('send-email', now() - interval '16 minutes'),
         ('send-email', now() + interval '1 hour')`,
    );
    await check();
    const problems = (await emails())
      .map((row) => row.data)
      .filter((data) => data !== null);
    expect(problems).toHaveLength(2);
  });

  test("a job that is due later isn't stuck", async () => {
    await admin(
      `INSERT INTO pgboss.job (name, created_on, start_after)
       VALUES ('send-email', now() - interval '1 day', now() + interval '1 hour')`,
    );
    await check({ BACKUPS_EXPECTED: false });
    expect(await emails()).toHaveLength(1);
  });

  test("notices a WAL file that PostgreSQL can't archive", async () => {
    await database.exec([
      "bash",
      "-c",
      `f="$PGDATA/pg_wal/archive_status/000000010000000000000001.ready"
       touch -d "16 minutes ago" "$f" && chown postgres "$f"`,
    ]);
    try {
      await check({ BACKUPS_EXPECTED: false });
      expect(await emails()).toHaveLength(1);
    } finally {
      await database.exec([
        "bash",
        "-c",
        `rm "$PGDATA/pg_wal/archive_status/000000010000000000000001.ready"`,
      ]);
    }
  });

  test("a disk it can't measure is a problem, and hides no other", async () => {
    await check({ DISK_PATHS: ["/not-there"] });
    const problems = (await emails()).map(
      ({ data }) => (data as { problems: string[] }).problems,
    );
    expect(problems.toSorted()).toEqual([
      ["No database backup has ever finished."],
      ["The disk at /not-there can't be checked."],
    ]);
  });

  test("a query that fails is a problem, and hides no other", async () => {
    await admin("REVOKE SELECT ON backup_run FROM palimpsa_worker");
    try {
      await check({ DISK_PATHS: ["/not-there"] });
    } finally {
      await admin("GRANT SELECT ON backup_run TO palimpsa_worker");
    }
    const problems = (await emails()).map(
      ({ data }) => (data as { problems: string[] }).problems,
    );
    expect(problems.toSorted()).toEqual([
      ["The age of the last backup can't be checked."],
      ["The disk at /not-there can't be checked."],
    ]);
  });

  test("a measurement that hangs is a problem, and hides no other", async () => {
    const blocker = new Client(database.connectionFor("postgres"));
    await blocker.connect();
    try {
      await blocker.query("BEGIN; LOCK TABLE backup_run");
      await check({ DISK_PATHS: ["/not-there"] });
    } finally {
      await blocker.end();
    }
    expect(await emails()).toHaveLength(2);
  }, 15_000);

  test("without anyone to email, it logs the problem", async () => {
    await check({ ALERT_EMAILS: [] });
    expect(await emails()).toEqual([]);
    expect(logs.text()).toContain("No database backup");
  });

  test("the founders' addresses never appear in the log", async () => {
    await check();
    expect(logs.text()).not.toContain("example.com");
  });
});
