import { z } from "zod";
import { defineJob, enqueue } from "../../platform/queue.js";
import { sendEmail } from "../email/index.js";
import { evaluateHealth } from "./checks.js";
import { measureHealth } from "./measure.js";

const SIX_HOURS = 6 * 60 * 60;

/** Emails the founders once every 6 hours for each kind of problem. */
export const checkHealth = defineJob({
  name: "check-health",
  schema: z.strictObject({}),
  cron: "*/15 * * * *",
  async handler(_data, { db, boss, config, logger }) {
    const { input, failed } = await measureHealth(db, config, logger);
    const problems = [...evaluateHealth(input), ...failed];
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
