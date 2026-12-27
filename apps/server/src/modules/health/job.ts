import { z } from "zod";
import { defineJob, enqueue, forgetDuplicates } from "../../platform/queue.js";
import { sendEmail } from "../email/index.js";
import { evaluateHealth } from "./checks.js";
import { measureHealth } from "./measure.js";

const SIX_HOURS = 6 * 60 * 60;
const PREFIX = "health:";

/**
 * Emails the founders about every new problem, and again every 6 hours while it
 * lasts. A problem that was gone at one check and is back at the next is new.
 */
export const checkHealth = defineJob({
  name: "check-health",
  schema: z.strictObject({}),
  cron: "*/15 * * * *",
  async handler(_data, { db, boss, config, logger, signal }) {
    const { input, failed, unknownKeys } = await measureHealth(
      db,
      config,
      logger,
    );
    // After a long hang, a newer check has already reported what's true now.
    signal.throwIfAborted();
    const problems = [...evaluateHealth(input), ...failed];
    if (problems.length > 0) logger.warn({ problems }, "health check failed");
    if (config.ALERT_EMAILS.length === 0) return;

    // What can't be measured isn't known to be solved.
    const open = [...problems.map(({ key }) => key), ...unknownKeys];
    try {
      await forgetDuplicates(db, sendEmail, {
        prefix: PREFIX,
        keep: open.map((key) => PREFIX + key),
      });
    } finally {
      // Also when that failed: the emails matter more. The job then still fails
      // and is tried again, or a problem that comes back would look old.
      for (const { key, message } of problems) {
        signal.throwIfAborted();
        const email = {
          template: "health-alert" as const,
          to: config.ALERT_EMAILS,
          problems: [message],
        };
        await enqueue(boss, sendEmail, email, {
          dedupeKey: PREFIX + key,
          dedupeSeconds: SIX_HOURS,
        });
      }
    }
  },
});
