import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openScreen, serverAnswers, serverIsDown } from "./helpers/screen";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const HEADING = "Notes anyone can open. Pages you own.";
const PARAGRAPH =
  "Open Palimpsa and start writing. Share the name, and anyone can join instantly. When you want more, claim your own space and make it public.";

describe("the About screen", () => {
  it.each(["/about", "/"])("says what Palimpsa is at %s", (address) => {
    serverAnswers({ status: "ok", version: "test" });
    openScreen(address);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(HEADING);
    expect(screen.getByText(PARAGRAPH)).toBeTruthy();
    expect(document.title).toBe("Palimpsa");
  });

  it("shows the running version in the footer", async () => {
    const fetch = serverAnswers({ status: "ok", version: "test" });
    openScreen("/about");

    const footer = within(screen.getByRole("contentinfo"));
    expect(await footer.findByText("Version test")).toBeTruthy();
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/v1/status");
  });

  it("leaves the version out while the server hasn't answered", () => {
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    openScreen("/about");

    expect(screen.getByRole("heading", { name: HEADING })).toBeTruthy();
    expect(screen.queryByText(/version/i)).toBeNull();
  });

  it.each([
    ["is down", serverIsDown],
    ["fails", () => serverAnswers({ error: { code: "x", message: "x" } }, 500)],
    ["answers something else", () => serverAnswers({ version: "test" })],
  ])("still shows, without a version, when the server %s", async (_, fail) => {
    fail();
    const { queries } = openScreen("/about");

    await waitFor(() => {
      expect(queries.getQueryState(["status"])?.status).toBe("error");
    });
    expect(screen.getByRole("heading", { name: HEADING })).toBeTruthy();
    expect(screen.getByText(PARAGRAPH)).toBeTruthy();
    expect(screen.queryByText(/version/i)).toBeNull();
  });
});
