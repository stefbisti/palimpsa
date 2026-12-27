import { DrizzleQueryError } from "drizzle-orm";

export type DescribedError = {
  message: string;
  name?: unknown;
  code?: unknown;
  stack?: unknown;
  /** The error behind this one, such as why `fetch` failed. */
  reason?: { message: string; code?: unknown };
};

/**
 * The parts of an error that are safe to log and store. Leaves out PostgreSQL's
 * `detail`, which can show a whole row, and Drizzle's own message, which lists
 * the values of the query.
 */
export function describeError(error: unknown): DescribedError {
  const source = unwrap(error);
  // pg-boss also reports plain objects, which aren't an `Error`.
  if (!hasMessage(source)) return { message: "an error without a message" };
  const { message, name, code, stack } = source;
  const cause = unwrap(source.cause);
  return {
    message,
    name,
    code,
    stack,
    ...(hasMessage(cause) && {
      reason: { message: cause.message, code: cause.code },
    }),
  };
}

function unwrap(error: unknown): unknown {
  return error instanceof DrizzleQueryError ? error.cause : error;
}

function hasMessage(value: unknown): value is {
  message: string;
  name?: unknown;
  code?: unknown;
  stack?: unknown;
  cause?: unknown;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
  );
}
