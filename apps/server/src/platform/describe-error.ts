import { DrizzleQueryError } from "drizzle-orm";

export type DescribedError = {
  message: string;
  name?: unknown;
  code?: unknown;
  stack?: string | undefined;
  /** The error behind this one, such as why `fetch` failed. */
  reason?: { message: string; code?: unknown };
};

/**
 * The parts of an error that are safe to log and store. Leaves out PostgreSQL's
 * `detail`, which can show a whole row, Drizzle's own message, which lists the
 * values of the query, and the message about a value that PostgreSQL refused.
 */
export function describeError(error: unknown): DescribedError {
  const source = unwrap(error);
  // pg-boss also reports plain objects, which aren't an `Error`.
  if (!hasMessage(source)) return { message: "an error without a message" };
  const { name, code } = source;
  const message = safeMessage(source);
  const stack =
    typeof source.stack === "string"
      ? source.stack.replace(source.message, () => message)
      : undefined;
  const cause = unwrap(source.cause);
  return {
    message,
    name,
    code,
    stack,
    ...(hasMessage(cause) && {
      reason: { message: safeMessage(cause), code: cause.code },
    }),
  };
}

/** Codes that start with 22 are about a value, and the message repeats it. */
function safeMessage({ message, code }: { message: string; code?: unknown }) {
  const isAboutValue = typeof code === "string" && /^22[0-9A-Z]{3}$/.test(code);
  return isAboutValue ? `PostgreSQL refused a value (${code})` : message;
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
