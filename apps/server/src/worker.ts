import { createServer } from "node:http";
import { createDb, databaseConnection } from "./db/client.js";
import { jobs } from "./jobs.js";
import { emailSettings } from "./modules/email/index.js";
import { measureDisk } from "./modules/health/index.js";
import { type Config, loadConfig } from "./platform/config.js";
import { createLogger, type Logger } from "./platform/logger.js";
import { createBoss, runJobs } from "./platform/queue.js";
import { stopOnSignal } from "./platform/shutdown.js";

/** Jobs that are still running after this are tried again later. */
const STOP_TIMEOUT_MS = 7_000;

/** For `ctx.db`. Under the 10 seconds that each health measurement gets. */
const QUERY_TIMEOUT_MS = 9_000;

/** Runs background jobs. Its server only answers Docker's health check. */
export function createWorker(config: Config, logger: Logger) {
  const connection = databaseConnection(config);
  const { db, close: closeDb } = createDb(connection, {
    queryTimeoutMs: QUERY_TIMEOUT_MS,
  });
  const boss = createBoss(connection, logger);
  let running = false;
  boss.on("stopped", () => (running = false));

  const server = createServer((request, response) => {
    const isCheck = request.method === "GET" && request.url === "/healthz";
    response.writeHead(isCheck ? (running ? 204 : 503) : 404).end();
  });

  return {
    server,
    boss,
    start: async (): Promise<void> => {
      // Wrong settings should show now, not when an alert doesn't arrive.
      emailSettings(config);
      await Promise.all(config.DISK_PATHS.map(measureDisk));
      await runJobs(jobs, { db, boss, config, logger });
      running = true;
    },
    close: async (): Promise<void> => {
      await boss.stop({ timeout: STOP_TIMEOUT_MS });
      await closeDb();
      if (server.listening) {
        await new Promise((resolve) => server.close(resolve));
      }
    },
  };
}

if (import.meta.main) {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  const worker = createWorker(config, logger);
  stopOnSignal({ logger, server: worker.server, close: worker.close });
  try {
    await worker.start();
    worker.server.listen(config.PORT, "0.0.0.0", () => {
      logger.info({ port: config.PORT }, "worker is listening");
    });
  } catch (error) {
    logger.fatal(error, "the worker can't start");
    process.exit(1);
  }
}
