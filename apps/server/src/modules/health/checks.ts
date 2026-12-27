export type HealthInput = {
  now: Date;
  /** By path, such as `/`. */
  diskUsedPercent: Record<string, number>;
  /** The last full or incremental backup of the database. */
  lastBackupAt: Date | null;
  oldestUnarchivedWalSeconds: number | null;
  oldestPendingJobSeconds: number | null;
  backupsExpected: boolean;
};

export type HealthProblem = {
  code: "disk" | "backup" | "wal" | "queue";
  /** The same for as long as it's the same problem, such as `disk:/`. */
  key: string;
  message: string;
};

const MAX_DISK_PERCENT = 80;
const MAX_BACKUP_AGE_HOURS = 26;
const MAX_WAIT_MINUTES = 15;

/** Decides what's wrong. Measuring happens in `measure.ts`. */
export function evaluateHealth(input: HealthInput): HealthProblem[] {
  const problems: HealthProblem[] = [];

  for (const [path, percent] of Object.entries(input.diskUsedPercent)) {
    if (percent > MAX_DISK_PERCENT) {
      problems.push({
        code: "disk",
        key: `disk:${path}`,
        // Rounded down, so 99.9% never reads as completely full.
        message: `The disk at ${path} is ${String(Math.floor(percent))}% full. The limit is ${String(MAX_DISK_PERCENT)}%.`,
      });
    }
  }

  if (input.backupsExpected) {
    const { lastBackupAt, now } = input;
    const limit = `for ${String(MAX_BACKUP_AGE_HOURS)} hours`;
    if (lastBackupAt === null) {
      problems.push({
        code: "backup",
        key: "backup",
        message: "No database backup has ever finished.",
      });
    } else if (hoursBetween(lastBackupAt, now) > MAX_BACKUP_AGE_HOURS) {
      problems.push({
        code: "backup",
        key: "backup",
        message: `No database backup has finished ${limit}. The last one was at ${lastBackupAt.toISOString()}.`,
      });
    }
  }

  if (isTooLong(input.oldestUnarchivedWalSeconds)) {
    problems.push({
      code: "wal",
      key: "wal",
      message: `Changes to the database have waited over ${String(MAX_WAIT_MINUTES)} minutes to be copied to the backup.`,
    });
  }
  if (isTooLong(input.oldestPendingJobSeconds)) {
    problems.push({
      code: "queue",
      key: "queue",
      message: `A background job has waited over ${String(MAX_WAIT_MINUTES)} minutes.`,
    });
  }
  return problems;
}

function hoursBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 3_600_000;
}

function isTooLong(seconds: number | null): boolean {
  return seconds !== null && seconds > MAX_WAIT_MINUTES * 60;
}
