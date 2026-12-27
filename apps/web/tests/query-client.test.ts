import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { statusResponseSchema } from "@palimpsa/shared";
import { apiGet } from "@/lib/api";
import { createQueryClient } from "@/lib/query-client";
import { serverAnswers, serverIsDown } from "./helpers/screen";

describe("the app's queries", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    onlineManager.setOnline(true);
  });

  /** Runs a query until it has given up, and says how it ended. */
  async function outcome() {
    const queries = createQueryClient();
    const query = {
      queryKey: ["thing"],
      queryFn: () => apiGet("/api/v1/thing", statusResponseSchema),
      retry: queries.getDefaultOptions().queries?.retry ?? 3,
    };
    queries.query(query).catch(() => undefined);
    await vi.advanceTimersByTimeAsync(60_000);
    const state = queries.getQueryState(["thing"]);
    return { status: state?.status, code: state?.error?.code };
  }

  it("reports a refusal at once", async () => {
    const fetch = serverAnswers(
      { error: { code: "not_found", message: "Not found" } },
      404,
    );
    expect(await outcome()).toEqual({ status: "error", code: "not_found" });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("tries three times more when the server can't be reached", async () => {
    const fetch = serverAnswers("Bad gateway", 502);
    expect(await outcome()).toEqual({ status: "error", code: "unreachable" });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("reports an error offline too, instead of loading forever", async () => {
    onlineManager.setOnline(false);
    serverIsDown();
    expect(await outcome()).toEqual({ status: "error", code: "unreachable" });
  });

  it("asks again when the connection returns", () => {
    const options = createQueryClient().getDefaultOptions().queries;
    expect(options?.refetchOnReconnect).toBe(true);
  });
});
