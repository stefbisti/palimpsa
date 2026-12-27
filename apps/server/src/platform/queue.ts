import { type Db, type JobResult, PgBoss } from "pg-boss";
import type { z } from "zod";
import type { Database, DbConnection } from "../db/client.js";
import type { Config } from "./config.js";
import type { Logger } from "./logger.js";

export type JobContext = {
  db: Database;
  boss: PgBoss;
  config: Config;
  logger: Logger;
  /** A UUID that stays the same when the job is tried again. */
  jobId: string;
};

export type Job<T> = {
  name: string;
  schema: z.ZodType<T>;
  /** In UTC. The schema must accept `{}`, which is what a schedule sends. */
  cron?: string;
  /** Can run twice for one job, for example after a lost connection. */
  handler(data: T, ctx: JobContext): Promise<void>;
};

export function defineJob<T>(options: Job<T>): Job<T> {
  return options;
}

/** Throw this when trying again can't help. Any other error is retried. */
export class PermanentJobError extends Error {}

/** Five tries: at once, then after about 1, 2, 4 and 8 minutes at most. */
const retrySettings = { retryLimit: 4, retryDelay: 30, retryBackoff: true };

/** Services never change pg-boss's schema. Only `migrate.ts` does. */
export function createBoss(
  connection: DbConnection,
  logger: Logger,
  options: { supervise?: boolean; schedule?: boolean } = {},
): PgBoss {
  const boss = new PgBoss({ ...connection, ...options, migrate: false });
  // Without a listener, an error would end the process.
  boss.on("error", (error) => {
    logger.error({ err: describeError(error) }, "the job queue has a problem");
  });
  boss.on("warning", ({ message }) => {
    logger.warn({ warning: message }, "the job queue has a warning");
  });
  return boss;
}

/** Runs during migrations, because services may not create queues. */
export async function createQueues(
  boss: PgBoss,
  jobs: Job<unknown>[],
): Promise<void> {
  for (const { name } of jobs) {
    await boss.createQueue(name, retrySettings);
    // An existing queue keeps its old settings otherwise.
    await boss.updateQueue(name, retrySettings);
  }
}

/**
 * Queues a job. With a `dedupeKey`, it does nothing if a job with the same key
 * was queued in the last `dedupeSeconds`, unless that one failed for good.
 */
export async function enqueue<T>(
  boss: PgBoss,
  job: Job<T>,
  data: T,
  dedupe?: { dedupeKey: string; dedupeSeconds: number },
): Promise<void> {
  job.schema.parse(data);
  if (dedupe === undefined) {
    await boss.send(job.name, data as object);
    return;
  }
  const { dedupeKey, dedupeSeconds } = dedupe;
  // pg-boss's own `singletonSeconds` counts in fixed time slots, so two jobs a
  // minute apart can both get through.
  await inTransaction(boss, async (db) => {
    await db.executeSql(
      "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
      [job.name, dedupeKey],
    );
    const { rows } = await db.executeSql(
      `SELECT FROM pgboss.job
       WHERE name = $1 AND singleton_key = $2
         AND state NOT IN ('failed', 'cancelled')
         AND created_on > now() - make_interval(secs => $3)
       LIMIT 1`,
      [job.name, dedupeKey, dedupeSeconds],
    );
    if (rows.length > 0) return;
    await boss.send(job.name, data as object, { db, singletonKey: dedupeKey });
  });
}

async function inTransaction(
  boss: PgBoss,
  run: (db: Db) => Promise<void>,
): Promise<void> {
  const transaction = await boss.getDb().beginTransaction?.();
  if (transaction === undefined) {
    throw new Error("This pg-boss connection has no transactions");
  }
  try {
    await run(transaction.db);
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

/** Starts working on every job, and makes the schedules match the list. */
export async function runJobs(
  jobs: Job<unknown>[],
  ctx: Omit<JobContext, "jobId">,
): Promise<void> {
  const { boss } = ctx;
  for (const job of jobs) {
    await boss.work<unknown>(job.name, { perJobResults: true }, (batch) =>
      Promise.all(
        batch.map(({ id, data }) => runJob(job, data, { ...ctx, jobId: id })),
      ),
    );
  }

  const scheduled = new Set<string>();
  for (const { name, cron } of jobs) {
    if (cron === undefined) continue;
    scheduled.add(name);
    await boss.schedule(name, cron, {});
  }
  // A removed job would otherwise be queued forever, with nobody to run it.
  for (const { name, key } of await boss.getSchedules()) {
    if (!scheduled.has(name)) await boss.unschedule(name, key);
  }
}

async function runJob(
  job: Job<unknown>,
  data: unknown,
  ctx: JobContext,
): Promise<JobResult> {
  const { jobId: id, logger } = ctx;
  try {
    const parsed = job.schema.safeParse(data);
    if (!parsed.success) {
      // Zod's own message can repeat parts of the data.
      const fields = parsed.error.issues.map(({ path }) => path.join("."));
      throw new PermanentJobError(`Invalid job data: ${fields.join(", ")}`);
    }
    await job.handler(parsed.data, ctx);
    return { id, status: "completed" };
  } catch (error) {
    const permanent = error instanceof PermanentJobError;
    const err = describeError(error);
    logger.error({ job: job.name, jobId: id, permanent, err }, "job failed");
    // "deadletter" is how pg-boss skips the tries that are left.
    return {
      id,
      status: permanent ? "deadletter" : "failed",
      output: { message: err.message },
    };
  }
}

/** Without PostgreSQL's `detail`, which can show a whole row. */
function describeError(error: unknown) {
  if (!(error instanceof Error)) return { message: "not an Error" };
  const { name, message, stack } = error;
  const code = "code" in error ? error.code : undefined;
  return { type: name, code, message, stack };
}
