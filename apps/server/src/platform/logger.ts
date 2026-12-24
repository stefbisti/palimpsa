import type { FastifyRequest } from "fastify";
import {
  type DestinationStream,
  type Logger,
  pino,
  stdSerializers,
} from "pino";
import type { Config } from "./config.js";

export type { Logger };

const secretNames = "key|token|authorization|cookie|set-cookie|password";
const jsonString = String.raw`"(?:[^"\\]|\\.)*"`;

/** `"token":"…"` or `"set-cookie":["…"]`, at any depth. */
const secretField = new RegExp(
  String.raw`("(?:${secretNames})":)(?:${jsonString}|\[(?:${jsonString},?)*\])`,
  "gi",
);
/** `?key=…` inside any text, such as an error message with an address. */
const secretParameter = new RegExp(
  String.raw`([?&](?:${secretNames})=)[^&\s"\\]+`,
  "gi",
);

/** JSON logs, with secrets removed from every finished line. */
export function createLogger(
  config: Config,
  destination: DestinationStream = pino.destination(1),
): Logger {
  return pino(
    {
      level: config.LOG_LEVEL,
      serializers: { req: describeRequest, err: stdSerializers.err },
      hooks: {
        streamWrite: (line) =>
          line
            .replace(secretField, '$1"[removed]"')
            .replace(secretParameter, "$1[removed]"),
      },
    },
    destination,
  );
}

/**
 * Leaves out headers, the query and path parameters, because each can hold a
 * secret. `/invites/abc` is logged as its route, `/invites/:token`.
 */
function describeRequest(request: FastifyRequest) {
  return {
    method: request.method,
    path: request.routeOptions.url ?? request.url.split("?")[0],
    host: request.host,
    remoteAddress: request.ip,
  };
}
