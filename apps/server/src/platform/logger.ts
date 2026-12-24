import type { FastifyRequest } from "fastify";
import {
  type DestinationStream,
  type Logger,
  pino,
  stdSerializers,
} from "pino";
import type { Config } from "./config.js";

export type { Logger };

const secretNames = "[\\w-]*(?:key|token|password|secret|authorization|cookie)";

/**
 * A field such as `token` or `DB_APP_PASSWORD`, at any depth. Node puts the
 * bytes of an unreadable request, headers included, in `rawPacket`.
 */
const secretField = new RegExp(`^(?:${secretNames}|rawPacket)$`, "i");
/**
 * `?key=…` or `Bearer …` in text, such as an error message with an address.
 * The lookbehind keeps it fast: without it, a long `a-a-a-…` takes seconds.
 */
const secretText = new RegExp(
  String.raw`((?<![\w-])${secretNames}=|\bBearer\s+)[^&\s]+`,
  "gi",
);

/**
 * JSON logs. A filter removes secrets from every finished line, but it only
 * knows names, so it's a backstop: never log a secret on purpose.
 */
export function createLogger(
  config: Config,
  destination: DestinationStream = pino.destination(1),
): Logger {
  return pino(
    {
      level: config.LOG_LEVEL,
      serializers: { req: describeRequest, err: stdSerializers.err },
      hooks: { streamWrite: removeSecrets },
    },
    destination,
  );
}

function removeSecrets(line: string): string {
  const cleaned: unknown = JSON.parse(line, (name, value: unknown) => {
    if (secretField.test(name)) return "[removed]";
    if (typeof value !== "string") return value;
    return value.replace(secretText, "$1[removed]");
  });
  return `${JSON.stringify(cleaned)}\n`;
}

/**
 * Leaves out headers, the query and path parameters, because each can hold a
 * secret. `/invites/abc` is logged as its route, `/invites/:token`,
 * and an address without a route isn't logged at all: it can be a mistyped one.
 */
function describeRequest(request: Partial<FastifyRequest>) {
  return {
    method: request.method,
    path: request.routeOptions?.url ?? "(no route)",
    host: request.host,
    remoteAddress: request.ip,
  };
}
