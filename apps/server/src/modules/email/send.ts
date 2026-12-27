import { z } from "zod";
import type { Config } from "../../platform/config.js";
import { defineJob, PermanentJobError } from "../../platform/queue.js";
import { emailSchema, renderEmail } from "./templates.js";

const brevoUrl = "https://api.brevo.com/v3/smtp/email";
const sender = { name: "Palimpsa", email: "no-reply@palimpsa.app" };
const TIMEOUT_MS = 10_000;

const brevoErrorSchema = z.object({ code: z.string().regex(/^\w{1,50}$/) });

/**
 * How to send emails. The worker calls this before it starts, because a missing
 * setting would otherwise go unnoticed until an alert doesn't arrive.
 */
export function emailSettings(
  config: Config,
): { mode: "log" } | { mode: "brevo"; apiKey: string } {
  if (config.EMAIL_MODE === undefined && config.NODE_ENV === "production") {
    throw new Error("Invalid configuration. Missing: EMAIL_MODE");
  }
  if (config.EMAIL_MODE !== "brevo") return { mode: "log" };

  const apiKey = config.BREVO_API_KEY;
  const missing = [
    ...(apiKey === undefined ? ["BREVO_API_KEY"] : []),
    ...(config.ALERT_EMAILS.length === 0 ? ["ALERT_EMAILS"] : []),
  ];
  if (apiKey === undefined || missing.length > 0) {
    throw new Error(`Invalid configuration. Missing: ${missing.join(", ")}`);
  }
  return { mode: "brevo", apiKey };
}

/** `url` is only given in tests. */
export function createSendEmail(url = brevoUrl) {
  return defineJob({
    name: "send-email",
    schema: emailSchema,
    async handler(email, { config, logger, jobId, signal }) {
      const settings = emailSettings(config);
      const { template, to } = email;
      const { subject, text } = renderEmail(email, config.PALIMPSA_DOMAIN);
      // Never log the addresses.
      const about = { template, recipients: to.length };
      if (settings.mode === "log") {
        logger.info({ ...about, subject, text }, "email not sent, only logged");
        return;
      }

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "api-key": settings.apiKey,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender,
          to: to.map((address) => ({ email: address })),
          subject,
          textContent: text,
          // Brevo sends an email with the same key only once in 30 minutes.
          headers: { idempotencyKey: jobId },
        }),
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      });
      if (response.ok) {
        await response.body?.cancel();
        logger.info(about, "email sent");
        return;
      }

      const code = await readErrorCode(response);
      if (code === "duplicate_parameter") {
        logger.info(about, "email was already sent by an earlier try");
        return;
      }
      const message = `Brevo answered ${String(response.status)} (${code})`;
      const temporary =
        response.status >= 500 || [408, 429].includes(response.status);
      throw temporary ? new Error(message) : new PermanentJobError(message);
    },
  });
}

export const sendEmail = createSendEmail();

/** Only the code: Brevo's message can repeat an address. */
async function readErrorCode(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = brevoErrorSchema.safeParse(body);
  return parsed.success ? parsed.data.code : "no code";
}
