import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError, apiGet } from "@/lib/api";
import { serverAnswers, serverIsDown } from "./helpers/screen";

afterEach(() => {
  vi.unstubAllGlobals();
});

const schema = z.strictObject({ name: z.string() });

async function failure() {
  const error: unknown = await apiGet("/api/v1/thing", schema).catch(
    (error: unknown) => error,
  );
  expect(error).toBeInstanceOf(ApiError);
  const { status, code } = error as ApiError;
  return { status, code };
}

describe("apiGet", () => {
  it("returns the answer when it matches the schema", async () => {
    const fetch = serverAnswers({ name: "blue otter" });

    expect(await apiGet("/api/v1/thing", schema)).toEqual({
      name: "blue otter",
    });
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/v1/thing");
  });

  it("throws when the answer doesn't match the schema", async () => {
    serverAnswers({ name: 7 });
    expect(await failure()).toEqual({ status: 200, code: "invalid_response" });
  });

  it("throws when the answer isn't JSON", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("<!doctype html>")),
    );
    expect(await failure()).toEqual({ status: 200, code: "invalid_response" });
  });

  it("throws the server's own code when it refuses", async () => {
    serverAnswers({ error: { code: "not_found", message: "Not found" } }, 404);
    expect(await failure()).toEqual({ status: 404, code: "not_found" });
  });

  it("throws when a refusal isn't in the server's format", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("Bad gateway", { status: 502 })),
    );
    expect(await failure()).toEqual({ status: 502, code: "invalid_response" });
  });

  it("throws when the server can't be reached", async () => {
    serverIsDown();
    expect(await failure()).toEqual({ status: 0, code: "unreachable" });
  });
});
