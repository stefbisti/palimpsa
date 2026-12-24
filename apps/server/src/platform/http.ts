import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, {
  type FastifyBaseLogger,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import {
  type FastifyPluginAsyncZod,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import type { Config } from "./config.js";
import { AppError, errorBody, notFound, toAppError } from "./errors.js";
import type { Logger } from "./logger.js";

/** Docker's `edge` network. Only Caddy talks to us from there. */
const EDGE_NETWORK = "172.30.0.0/24";
const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

const NOT_FOUND_PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Not found</title>
<h1>Not found</h1>
</html>
`;

/** A Fastify server with every protection an endpoint needs already on. */
export async function buildHttpServer(
  config: Config,
  deps: { logger: Logger; routes: FastifyPluginAsyncZod[] },
): Promise<FastifyInstance> {
  // Typed as Fastify's own logger, or the server's type would depend on pino.
  const loggerInstance: FastifyBaseLogger = deps.logger;
  const app = Fastify({
    loggerInstance,
    trustProxy: EDGE_NETWORK,
    // While stopping, still answer what arrives on open connections.
    return503OnClosing: false,
    frameworkErrors: sendError,
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(sendError);

  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
    strictTransportSecurity: {
      maxAge: 63_072_000,
      includeSubDomains: true,
      preload: true,
    },
    xFrameOptions: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  });
  // Counts per IP address, and per /64 network for IPv6.
  await app.register(rateLimit, {
    max: 300,
    timeWindow: 60_000,
    errorResponseBuilder: () =>
      new AppError(429, "rate_limited", "Too many requests. Try again soon."),
  });

  refuseOtherHosts(app, config);
  limitUnknownAddresses(app);
  refuseOtherOrigins(app, config);

  app.setNotFoundHandler(() => {
    throw notFound();
  });
  app.get(
    "/healthz",
    { config: { rateLimit: false }, logLevel: "warn" },
    (_request, reply) => reply.code(204).send(),
  );
  for (const routes of deps.routes) await app.register(routes);

  return app;
}

/** Any host but the main one is a plain 404 page. Docker may ask for health. */
function refuseOtherHosts(app: FastifyInstance, config: Config) {
  const mainHost = config.PALIMPSA_DOMAIN.split(":")[0];
  const limit = app.rateLimit();

  app.addHook("onRequest", async function (request, reply) {
    const host = request.hostname.toLowerCase();
    if (host === mainHost) return;
    if (request.routeOptions.url === "/healthz" && LOCAL_HOSTS.includes(host)) {
      return;
    }
    await limit.call(this, request, reply);
    return reply
      .code(404)
      .type("text/html; charset=utf-8")
      .send(NOT_FOUND_PAGE);
  });
}

/** The rate limit plugin covers only routes that exist. */
function limitUnknownAddresses(app: FastifyInstance) {
  const limit = app.rateLimit();

  app.addHook("onRequest", async function (request, reply) {
    if (request.is404) await limit.call(this, request, reply);
  });
}

/** Requests that change something must come from our own pages. */
function refuseOtherOrigins(app: FastifyInstance, config: Config) {
  const ownOrigin = `https://${config.PALIMPSA_DOMAIN}`;

  // Runs after the rate limit (onRequest), so refused requests count too.
  app.addHook("preParsing", async (request) => {
    if (SAFE_METHODS.includes(request.method)) return;
    if (request.headers.origin !== ownOrigin) {
      throw new AppError(403, "bad_origin", "This request came from elsewhere");
    }
  });
}

function sendError(
  error: unknown,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  // The upload itself broke off. Nobody is left to read the answer. The message
  // is Node's own: a failure of ours can also end up in `errored`.
  if (
    error instanceof Error &&
    error === request.raw.errored &&
    error.message === "aborted"
  ) {
    request.log.info("the visitor left before the request was complete");
    void reply.code(400).send();
    return;
  }
  const answer = toAppError(error);
  if (answer.statusCode >= 500) request.log.error(error);
  void reply.code(answer.statusCode).send(errorBody(answer));
}
