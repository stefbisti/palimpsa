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
      Promise.resolve(new Response("Oops", { status: 500 })),
    );
    expect(await failure()).toEqual({ status: 500, code: "invalid_response" });
  });

  it.each([502, 503, 504])(
    "knows a proxy's %i means that the server can't be reached",
    async (status) => {
      vi.stubGlobal("fetch", () =>
        Promise.resolve(new Response("Bad gateway", { status })),
      );
      expect(await failure()).toEqual({ status, code: "unreachable" });
    },
  );

  it("keeps the server's own code, also with a 503", async () => {
    serverAnswers({ error: { code: "paused", message: "Paused" } }, 503);
    expect(await failure()).toEqual({ status: 503, code: "paused" });
  });

  it("throws when the connection breaks halfway through the answer", async () => {
    const broken = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(broken)));
    expect(await failure()).toEqual({ status: 0, code: "unreachable" });
  });

  it("throws when the server can't be reached", async () => {
    serverIsDown();
    expect(await failure()).toEqual({ status: 0, code: "unreachable" });
  });
});
