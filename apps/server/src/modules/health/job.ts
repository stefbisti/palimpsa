import { statfs } from "node:fs/promises";
import { inArray, max, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "../../db/client.js";
import { backupRun } from "../../db/schema.js";
import { defineJob, enqueue } from "../../platform/queue.js";
import { sendEmail } from "../email/index.js";
import { evaluateHealth } from "./checks.js";

const SIX_HOURS = 6 * 60 * 60;

/** Emails the founders once every 6 hours for each kind of problem. */
export const checkHealth = defineJob({
  name: "check-health",
  schema: z.strictObject({}),
  cron: "*/15 * * * *",
  async handler(_data, { db, boss, config, logger }) {
    const problems = evaluateHealth({
      now: new Date(),
      diskUsedPercent: await measureDisks(config.DISK_PATHS),
      ...(await measureDatabase(db)),
      backupsExpected: config.BACKUPS_EXPECTED,
    });
    if (problems.length > 0) logger.warn({ problems }, "health check failed");
    if (config.ALERT_EMAILS.length === 0) return;

    // One email per kind, also when two disks are full.
    const kinds = Map.groupBy(problems, ({ code }) => code);
    for (const [code, found] of kinds) {
      const email = {
        template: "health-alert" as const,
        to: config.ALERT_EMAILS,
        problems: found.map(({ message }) => message),
      };
      await enqueue(boss, sendEmail, email, {
        dedupeKey: `health-${code}`,
        dedupeSeconds: SIX_HOURS,
      });
    }
  },
});

/** How full each disk is, counted like `df`. Fails if it can't read a path. */
export async function measureDisks(
  paths: string[],
): Promise<Record<string, number>> {
  const entries = paths.map(async (path) => {
    const { blocks, bfree, bavail } = await statfs(path);
    const used = blocks - bfree;
    return [path, (used / (used + bavail)) * 100] as const;
  });
  return Object.fromEntries(await Promise.all(entries));
}

async function measureDatabase(db: Database) {
  const [backup] = await db
    .select({ lastBackupAt: max(backupRun.finishedAt) })
    .from(backupRun)
    .where(inArray(backupRun.kind, ["full", "incr"]));

  // PostgreSQL keeps a `.ready` file for each WAL file it still has to archive.
  // Jobs that are due later, such as the next try of a failed one, aren't stuck.
  const { rows } = await db.execute<{ wal: number | null; job: number | null }>(
    sql`SELECT
      (SELECT extract(epoch FROM now() - min(modification))::float8
       FROM pg_ls_archive_statusdir() WHERE name LIKE '%.ready') AS wal,
      (SELECT extract(epoch FROM now() - min(start_after))::float8
       FROM pgboss.job
       WHERE state IN ('created', 'retry') AND start_after <= now()
         AND NOT blocked) AS job`,
  );
  return {
    lastBackupAt: backup?.lastBackupAt ?? null,
    oldestUnarchivedWalSeconds: rows[0]?.wal ?? null,
    oldestPendingJobSeconds: rows[0]?.job ?? null,
  };
}
