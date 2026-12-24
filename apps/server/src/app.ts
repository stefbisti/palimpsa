import { statusRoutes } from "./modules/status/index.js";
import { type Config, loadConfig } from "./platform/config.js";
import { buildHttpServer } from "./platform/http.js";
import { createLogger, type Logger } from "./platform/logger.js";
import { stopOnSignal } from "./platform/shutdown.js";

/** The REST API. Every module's routes are listed here. */
export function createApp(config: Config, logger: Logger) {
  return buildHttpServer(config, {
    logger,
    routes: [statusRoutes(config.APP_VERSION)],
  });
}

if (import.meta.main) {
  const config = loadConfig(process.env);
  const logger = createLogger(config);
  const app = await createApp(config, logger);
  stopOnSignal({ logger, server: app.server, close: () => app.close() });
  await app.listen({ host: "0.0.0.0", port: config.PORT });
}
