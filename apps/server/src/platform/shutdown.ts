import type { Server } from "node:http";
import type { Socket } from "node:net";
import type { Logger } from "./logger.js";

/** Docker kills a container 10 seconds after asking it to stop. */
const DEADLINE_MS = 9_000;

type ShutdownOptions = {
  logger: Logger;
  server: Server;
  /** Stops accepting requests and resolves when the open ones are done. */
  close: () => Promise<unknown>;
  exit: (code: number) => void;
};

/**
 * Returns a function that closes the server once and ends the process. Call it
 * before the server listens, so it knows about every open request.
 */
export function createShutdown({
  logger,
  server,
  close,
  exit,
}: ShutdownOptions) {
  const closeIdleConnections = trackConnections(server);
  // Node also calls this itself when the server closes.
  server.closeIdleConnections = closeIdleConnections;
  let started = false;

  return async () => {
    if (started) return;
    started = true;
    logger.info("stopping");

    const deadline = setTimeout(() => {
      logger.warn("requests were still open at the deadline");
      exit(1);
    }, DEADLINE_MS);
    // Closing drops only the connections that are idle right then. Caddy keeps
    // the others open after their request, which would hold us to the deadline.
    const sweep = setInterval(closeIdleConnections, 100);

    let exitCode = 0;
    try {
      await close();
    } catch (error) {
      logger.error(error, "stopping failed");
      exitCode = 1;
    }
    clearTimeout(deadline);
    clearInterval(sweep);
    exit(exitCode);
  };
}

/**
 * Returns a function that closes the connections without an open request.
 * Node's own version also cuts off answers that are still being sent.
 */
function trackConnections(server: Server) {
  const openRequests = new Map<Socket, number>();

  server.on("connection", (socket: Socket) => {
    openRequests.set(socket, 0);
    socket.once("close", () => openRequests.delete(socket));
  });
  server.on("request", ({ socket }, response) => {
    const add = (change: number) => {
      const open = openRequests.get(socket);
      if (open !== undefined) openRequests.set(socket, open + change);
    };
    add(1);
    response.once("close", () => {
      add(-1);
    });
  });

  // This includes websockets, so `close` must first say goodbye to those.
  return () => {
    for (const [socket, open] of openRequests) {
      if (open === 0) socket.destroy();
    }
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
