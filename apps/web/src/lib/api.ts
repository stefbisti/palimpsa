import { errorResponseSchema } from "@palimpsa/shared";
import type { z } from "zod";

/**
 * Why a request gave nothing we can use. `code` is the server's own, or
 * `unreachable` (`status` is 0, or the proxy's) or `invalid_response`.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(`The API request failed: ${String(status)} ${code}`, options);
    this.name = "ApiError";
  }
}

// `apiGet` throws nothing else, so a query's `error` has a `code`.
declare module "@tanstack/react-query" {
  interface Register {
    defaultError: ApiError;
  }
}

/** What the proxy in front of the server answers when the server is down. */
const PROXY_STATUSES = [502, 503, 504];

/** Gets an address such as `/api/v1/status` and checks what comes back. */
export async function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(path);
    text = await response.text();
  } catch (cause) {
    throw new ApiError(0, "unreachable", { cause });
  }
  if (!response.ok) {
    const { error } = check(response, text, errorResponseSchema);
    throw new ApiError(response.status, error.code);
  }
  return check(response, text, schema);
}

function check<T>(response: Response, text: string, schema: z.ZodType<T>): T {
  try {
    return schema.parse(JSON.parse(text));
  } catch (cause) {
    const code = PROXY_STATUSES.includes(response.status)
      ? "unreachable"
      : "invalid_response";
    throw new ApiError(response.status, code, { cause });
  }
}
