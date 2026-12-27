import { z } from "zod";

/** Every email there is. Later ones make this a union on `template`. */
export const emailSchema = z.strictObject({
  template: z.literal("health-alert"),
  to: z.array(z.email()).min(1),
  problems: z.array(z.string()).min(1),
});

export type Email = z.output<typeof emailSchema>;

/** `domain` tells an email from staging apart from one from production. */
export function renderEmail({ problems }: Email, domain: string) {
  return {
    subject: `Health alert from ${domain}`,
    text: [
      `The health check on ${domain} found a problem:`,
      "",
      ...problems.map((problem) => `- ${problem}`),
      "",
      "While it lasts, you get another email about every 6 hours.",
    ].join("\n"),
  };
}
