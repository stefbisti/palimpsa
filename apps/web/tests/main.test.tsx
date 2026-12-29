import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  // Each test runs main.tsx again.
  vi.resetModules();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("starts and checks answers without turning text into code", async () => {
  // The security policy forbids `new Function`, which Zod uses by default.
  const madeCode = vi.fn();
  const refuse = (_: unknown, ...rest: unknown[]) => {
    madeCode(...rest);
    throw new EvalError("refused by the security policy");
  };
  vi.stubGlobal(
    "Function",
    new Proxy(Function, { construct: refuse, apply: refuse }),
  );
  vi.stubGlobal("fetch", () =>
    Promise.resolve(Response.json({ status: "ok", version: "test" })),
  );
  vi.stubGlobal("scrollTo", vi.fn());
  document.body.innerHTML = '<div id="root"></div>';
  // Only now: Zod decides while loading, so no import above may load it.
  await import("@/main");

  expect(await screen.findByText("Version test")).toBeTruthy();
  expect(madeCode).not.toHaveBeenCalled();
});

it("uses the app's own rules for queries", async () => {
  // Only the waiting before another try. React needs the rest to be real.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const refuse = vi.fn(() =>
    Promise.resolve(
      Response.json(
        { error: { code: "not_found", message: "Not found" } },
        { status: 404 },
      ),
    ),
  );
  vi.stubGlobal("fetch", refuse);
  vi.stubGlobal("scrollTo", vi.fn());
  document.body.innerHTML = '<div id="root"></div>';
  await import("@/main");
  await vi.waitFor(() => {
    expect(refuse).toHaveBeenCalled();
  });
  await vi.advanceTimersByTimeAsync(60_000);

  // TanStack Query's own rules would try a refusal three times more.
  expect(refuse).toHaveBeenCalledOnce();
});
