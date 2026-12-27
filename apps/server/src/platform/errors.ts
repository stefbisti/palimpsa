import type { ErrorResponse } from "@palimpsa/shared";

/**
 * An error the client may see. Everything in it is sent as it is, so the
 * message must hold nothing internal. Any other error becomes a plain 500.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorBody({ code, message }: AppError): ErrorResponse {
  return { error: { code, message } };
}

export const notFound = () => new AppError(404, "not_found", "Not found");

/** Turns anything thrown into an error the client may see. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  // Only Fastify's own errors are about the request. A library's error can
  // also carry a statusCode, but then it's about a request we made.
  if (isFastifyError(error)) {
    if (error.statusCode === 413) {
      return new AppError(413, "too_large", "The request is too large");
    }
    if (error.statusCode === 415) {
      return new AppError(
        415,
        "unsupported_media_type",
        "This content type isn't supported",
      );
    }
    if (error.statusCode < 500) {
      return new AppError(400, "invalid_request", "Invalid request");
    }
  }
  return new AppError(500, "internal", "Something went wrong");
}

function isFastifyError(
  error: unknown,
): error is Error & { statusCode: number } {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code.startsWith("FST_") &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
  );
}
