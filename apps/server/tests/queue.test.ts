import type { PgBoss } from "pg-boss";
import { setTimeout as delay } from "node:timers/promises";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { createDb } from "../src/db/client.js";
import {
  createBoss,
  createQueues,
  defineJob,
  enqueue,
  type Job,
  PermanentJobError,
  runJobs,
} from "../src/platform/queue.js";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";
import { captureLogs, testConfig } from "./helpers/server.js";

let outcome: () => unknown = () => undefined;
const handled = vi.fn();
const greet = defineJob({
  name: "test-greet",
  schema: z.strictObject({ name: z.string() }),
  async handler(data, { jobId }) {
    handled(data, jobId);
    await outcome();
  },
});
const nightly = defineJob({
  name: "test-nightly",
  schema: z.strictObject({}),
  cron: "0 3 * * *",
  async handler() {
    // Only its schedule matters here.
  },
});

let database: Awaited<ReturnType<typeof startTestDatabase>>;
let connection: ReturnType<typeof createDb>;
let boss: PgBoss;
const logs = captureLogs();
const admin = (sql: string) => queryAs(database.connectionFor("postgres"), sql);
const states = async () =>
  (await admin("SELECT state FROM pgboss.job WHERE name = 'test-greet'")).map(
    (row) => row.state,
  );

async function asOwner(run: (owner: PgBoss) => Promise<void>) {
  const owner = createBoss(
    database.connectionFor("palimpsa_migrate"),
    logs.logger,
    { supervise: false, schedule: false },
  );
  await owner.start();
  try {
    await run(owner);
  } finally {
    await owner.stop();
  }
}

beforeAll(async () => {
  database = await startTestDatabase();
  await asOwner(async (owner) => {
    await createQueues(owner, [greet, nightly]);
    await owner.schedule("test-greet", "0 0 * * *");
  });
  const worker = database.connectionFor("palimpsa_worker");
  connection = createDb(worker);
  boss = createBoss(worker, logs.logger);
  await runJobs([greet, nightly], {
    db: connection.db,
    boss,
    config: testConfig,
    logger: logs.logger,
  });
}, START_TIMEOUT_MS);
afterAll(async () => {
  await boss.stop();
  await connection.close();
  await database.stop();
});
afterEach(async () => {
  outcome = () => undefined;
  handled.mockClear();
  await admin("DELETE FROM pgboss.job");
});

const eventually = (check: () => Promise<void>) =>
  vi.waitFor(check, { timeout: 10_000, interval: 100 });

test("runs a job with its data and id", async () => {
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["completed"]);
  });
  const [row] = await admin("SELECT id FROM pgboss.job");
  expect(handled).toHaveBeenCalledExactlyOnceWith({ name: "Ada" }, row?.id);
}, 15_000);

test("data that doesn't match its schema fails without calling the handler", async () => {
  await boss.send("test-greet", { name: 42, note: "PRIVATE123" });
  await eventually(async () => {
    expect(await states()).toEqual(["failed"]);
  });
  expect(handled).not.toHaveBeenCalled();
  expect(logs.text()).toContain("test-greet");
  expect(logs.text()).not.toContain("PRIVATE123");
}, 15_000);

test("refuses to queue data that doesn't match the schema", async () => {
  await expect(
    enqueue(boss, greet as Job<unknown>, { name: 42 }),
  ).rejects.toThrow();
  expect(await states()).toEqual([]);
});

test("an ordinary error is retried later, a permanent one never", async () => {
  outcome = () => {
    throw new Error("try again");
  };
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["retry"]);
  });
  const [row] = await admin(
    `SELECT retry_limit, start_after > now() + interval '10 seconds' AS later
     FROM pgboss.job`,
  );
  expect(row).toEqual({ retry_limit: 4, later: true });

  await admin("DELETE FROM pgboss.job");
  outcome = () => {
    throw new PermanentJobError("never again");
  };
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["failed"]);
  });
}, 25_000);

test("a failed job logs its reason, but not the row PostgreSQL shows", async () => {
  outcome = () => {
    throw Object.assign(new Error("duplicate key"), {
      code: "23505",
      detail: "Key (email)=(PRIVATE123) already exists.",
    });
  };
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["retry"]);
  });
  expect(logs.text()).toContain("23505");
  expect(logs.text()).not.toContain("PRIVATE123");
}, 15_000);

test("a failed query logs why, but not its values", async () => {
  outcome = () =>
    connection.db.execute(sql`SELECT ${"PRIVATE123"} FROM nowhere`);
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["retry"]);
  });
  expect(logs.text()).toContain('relation \\"nowhere\\" does not exist');
  expect(logs.text()).not.toContain("PRIVATE123");
  const [row] = await admin("SELECT output::text FROM pgboss.job");
  expect(row?.output).not.toContain("PRIVATE123");
}, 15_000);

// This is what `fetch` throws when it can't connect.
test("a failed job logs the cause behind its error", async () => {
  outcome = () => {
    const cause = Object.assign(new AggregateError([]), {
      code: "ECONNREFUSED",
    });
    throw new TypeError("fetch failed", { cause });
  };
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["retry"]);
  });
  expect(logs.text()).toContain("ECONNREFUSED");
}, 15_000);

test("a value that PostgreSQL refuses stays out of the log", async () => {
  outcome = () =>
    connection.db.execute(sql`SELECT ${"PRIVATE456"}::text::uuid`);
  await enqueue(boss, greet, { name: "Ada" });
  await eventually(async () => {
    expect(await states()).toEqual(["retry"]);
  });
  expect(logs.text()).toContain("22P02");
  expect(logs.text()).not.toContain("PRIVATE456");
}, 15_000);

test("a job that never ends doesn't block the next one", async () => {
  const setLimit = (seconds: number) =>
    admin(`UPDATE pgboss.queue SET expire_seconds = ${String(seconds)}
           WHERE name = 'test-greet'`);
  await setLimit(1);
  try {
    outcome = () => new Promise(() => undefined);
    await enqueue(boss, greet, { name: "Ada" });
    await eventually(async () => {
      expect(await states()).toEqual(["retry"]);
    });
    outcome = () => undefined;
    await enqueue(boss, greet, { name: "Grace" });
    await eventually(async () => {
      expect(await states()).toContain("completed");
    });
  } finally {
    await setLimit(900);
  }
}, 25_000);

test("logs what's wrong when pg-boss itself fails", async () => {
  await admin("REVOKE UPDATE ON pgboss.job_common FROM palimpsa_worker");
  try {
    await enqueue(boss, greet, { name: "Ada" });
    await eventually(async () => {
      expect(logs.text()).toContain("permission denied for table job_common");
    });
  } finally {
    await admin("GRANT UPDATE ON pgboss.job_common TO palimpsa_worker");
  }
}, 15_000);

test("schedules jobs with a cron, and forgets schedules nobody has", async () => {
  expect(
    (await boss.getSchedules()).map(({ name, cron, options }) => ({
      name,
      cron,
      missed: (options as { missed?: string }).missed,
    })),
    // "once" catches up after a restart. The default skips to the next time.
  ).toEqual([{ name: "test-nightly", cron: "0 3 * * *", missed: "once" }]);
});

test("changed retry settings reach a queue that exists", async () => {
  await admin(
    "UPDATE pgboss.queue SET retry_limit = 0 WHERE name = 'test-greet'",
  );
  await asOwner((owner) => createQueues(owner, [greet]));
  expect(
    await admin(
      "SELECT retry_limit FROM pgboss.queue WHERE name = 'test-greet'",
    ),
  ).toEqual([{ retry_limit: 4 }]);
});

const once = { dedupeKey: "a", dedupeSeconds: 3600 };
/** Queues a job that nobody works on, so its state stays as the test sets it. */
const send = (options = once) => enqueue(boss, nightly, {}, options);
const count = async () =>
  (await admin("SELECT FROM pgboss.job WHERE name = 'test-nightly'")).length;

test("a duplicate is dropped for the whole time, not per time slot", async () => {
  await send();
  await admin(
    "UPDATE pgboss.job SET created_on = now() - interval '59 minutes'",
  );
  await send();
  expect(await count()).toBe(1);
  await admin(
    "UPDATE pgboss.job SET created_on = now() - interval '61 minutes'",
  );
  await send();
  expect(await count()).toBe(2);
});

test("another key isn't a duplicate", async () => {
  await send();
  await send({ ...once, dedupeKey: "b" });
  expect(await count()).toBe(2);
});

test("a job that failed for good doesn't block the next one", async () => {
  await send();
  await admin("UPDATE pgboss.job SET state = 'failed'");
  await send();
  expect(await count()).toBe(2);
});

test("two at the same moment queue one job", async () => {
  const other = createDb(database.connectionFor("palimpsa_worker"));
  try {
    let second: Promise<void> | undefined;
    await other.db.transaction(async (tx) => {
      // The first one, halfway: it has the lock, and its job isn't visible yet.
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext('test-nightly'), hashtext('a'))`,
      );
      await tx.execute(
        sql`INSERT INTO pgboss.job (name, singleton_key) VALUES ('test-nightly', 'a')`,
      );
      second = send();
      await delay(500);
    });
    await second;
  } finally {
    await other.close();
  }
  expect(await count()).toBe(1);
});
