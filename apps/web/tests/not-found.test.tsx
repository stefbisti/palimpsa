import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openScreen, serverAnswers } from "./helpers/screen";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the Not found screen", () => {
  it.each(["/nothing-here", "/about/nothing", "/a/b/c"])(
    "shows at the unknown address %s",
    (address) => {
      openScreen(address);

      expect(screen.getByRole("heading", { name: "Not found" })).toBeTruthy();
      expect(screen.getByText("There's nothing at this address.")).toBeTruthy();
      expect(document.title).toBe("Not found · Palimpsa");
    },
  );

  it("leads to the homepage", async () => {
    serverAnswers({ status: "ok", version: "test" });
    openScreen("/nothing-here");
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    fireEvent.click(screen.getByRole("link", { name: "Go to Palimpsa" }));

    expect(
      await screen.findByRole("heading", { name: /Notes anyone can open/ }),
    ).toBeTruthy();
    // It opens at the top, also when the last screen was scrolled down.
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
