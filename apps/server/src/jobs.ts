import { sendEmail } from "./modules/email/index.js";
import { checkHealth } from "./modules/health/index.js";
import type { Job } from "./platform/queue.js";

/** Every job. `migrate.ts` creates their queues and `worker.ts` runs them. */
export const jobs: Job<unknown>[] = [checkHealth, sendEmail];
