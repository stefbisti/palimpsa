import type { Logger } from "./logger.js";

/** Docker kills a container 10 seconds after asking it to stop. */
const DEADLINE_MS = 9_000;

type ShutdownOptions = {
  logger: Logger;
  /** Stops accepting requests and resolves when the open ones are done. */
  close: () => Promise<unknown>;
  exit: (code: number) => void;
};

/** Returns a function that closes the server once and ends the process. */
export function createShutdown({ logger, close, exit }: ShutdownOptions) {
  let started = false;

  return async () => {
    if (started) return;
    started = true;
    logger.info("stopping");

    const deadline = setTimeout(() => {
      logger.warn("requests were still open at the deadline");
      exit(1);
    }, DEADLINE_MS);
    try {
      await close();
    } catch (error) {
      logger.error(error, "stopping failed");
      clearTimeout(deadline);
      exit(1);
      return;
    }
    clearTimeout(deadline);
    exit(0);
  };
}

/** Every entry point calls this, so all of them stop the same way. */
export function stopOnSignal(options: Omit<ShutdownOptions, "exit">) {
  const shutdown = createShutdown({
    ...options,
    exit: (code) => process.exit(code),
  });
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}
