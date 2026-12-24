import { createServer, type Server } from "node:http";
import { promisify } from "node:util";
import { type Config, loadConfig } from "./platform/config.js";
import { errorBody, notFound } from "./platform/errors.js";
import { createLogger, type Logger } from "./platform/logger.js";
import { stopOnSignal } from "./platform/shutdown.js";

/** Live editing. For now it only answers its health check. */
export function createCollabServer(_config: Config, logger: Logger): Server {
  // Without an "upgrade" listener, Node hands websocket requests to this
  // handler too, so they get a 404.
  return createServer((request, response) => {
    const path = request.url?.split("?")[0];
    const isUpgrade = request.headers.upgrade !== undefined;
    if (request.method === "GET" && path === "/collab/health" && !isUpgrade) {
      response.writeHead(204).end();
      return;
    }
    logger.debug({ method: request.method }, "not found");
    response
      .writeHead(404, {
        "content-type": "application/json; charset=utf-8",
        connection: "close",
      })
      .end(JSON.stringify(errorBody(notFound())));
  });
}

if (import.meta.main) {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  const server = createCollabServer(config, logger);
  stopOnSignal({ logger, server, close: promisify(server.close.bind(server)) });
  server.listen(config.PORT, "0.0.0.0", () => {
    logger.info(`listening on port ${String(config.PORT)}`);
  });
}
