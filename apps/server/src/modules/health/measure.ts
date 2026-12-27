import { statfs } from "node:fs/promises";
import { inArray, max, type SQL, sql } from "drizzle-orm";
import type { Database } from "../../db/client.js";
import { backupRun } from "../../db/schema.js";
import type { Config } from "../../platform/config.js";
import { describeError } from "../../platform/describe-error.js";
import type { Logger } from "../../platform/logger.js";
import { waitFor } from "../../platform/wait-for.js";
import type { HealthInput, HealthProblem } from "./checks.js";

const TIMEOUT_MS = 10_000;

/**
 * Measures everything `evaluateHealth` needs. A part that can't be measured is a
 * problem of its own, and never keeps the others from being checked.
 */
export async function measureHealth(
  db: Database,
  config: Config,
  logger: Logger,
): Promise<{
  input: HealthInput;
  failed: HealthProblem[];
  /** Keys of the problems that may or may not be there. */
  unknownKeys: string[];
}> {
  const failed: HealthProblem[] = [];
  const unknownKeys: string[] = [];
  /** `healthy` is the value that raises no second problem. */
  const attempt = async <T>(
    code: HealthProblem["code"],
    what: string,
    healthy: T,
    measure: () => Promise<T>,
    key: string = code,
  ): Promise<T> => {
    try {
      return await waitFor(
        measure(),
        AbortSignal.timeout(TIMEOUT_MS),
        "Measuring took too long",
      );
    } catch (error) {
      logger.error({ code, err: describeError(error) }, "can't check health");
      unknownKeys.push(key);
      failed.push({
        code,
        key: `${key}:unknown`,
        message: `${what} can't be checked.`,
      });
      return healthy;
    }
  };

  const now = new Date();
  const diskUsedPercent: Record<string, number> = {};
  for (const path of config.DISK_PATHS) {
    diskUsedPercent[path] = await attempt(
      "disk",
      `The disk at ${path}`,
      0,
      () => measureDisk(path),
      `disk:${path}`,
    );
  }
  const input = {
    now,
    diskUsedPercent,
    lastBackupAt: await attempt(
      "backup",
      "The age of the last backup",
      now,
      () => findLastBackup(db),
    ),
    oldestUnarchivedWalSeconds: await attempt(
      "wal",
      "The copying of database changes",
      null,
      () => measureSeconds(db, oldestWal),
    ),
    oldestPendingJobSeconds: await attempt(
      "queue",
      "The queue of background jobs",
      null,
      () => measureSeconds(db, oldestJob),
    ),
    backupsExpected: config.BACKUPS_EXPECTED,
  };
  return { input, failed, unknownKeys };
}

/** How full a disk is in percent, counted like `df`. */
export async function measureDisk(path: string): Promise<number> {
  const { blocks, bfree, bavail } = await statfs(path);
  const used = blocks - bfree;
  return (used / (used + bavail)) * 100;
}

async function findLastBackup(db: Database): Promise<Date | null> {
  const [row] = await db
    .select({ at: max(backupRun.finishedAt) })
    .from(backupRun)
    .where(inArray(backupRun.kind, ["full", "incr"]));
  return row?.at ?? null;
}

/** PostgreSQL keeps a `.ready` file for each WAL file it still has to archive. */
const oldestWal = sql`
  SELECT extract(epoch FROM now() - min(modification))::float8 AS seconds
  FROM pg_ls_archive_statusdir() WHERE name LIKE '%.ready'`;

/** Jobs that are due later, such as the next try of a failed one, aren't stuck. */
const oldestJob = sql`
  SELECT extract(epoch FROM now() - min(start_after))::float8 AS seconds
  FROM pgboss.job
  WHERE state IN ('created', 'retry') AND start_after <= now() AND NOT blocked`;

async function measureSeconds(db: Database, query: SQL) {
  const { rows } = await db.execute<{ seconds: number | null }>(query);
  return rows[0]?.seconds ?? null;
}
