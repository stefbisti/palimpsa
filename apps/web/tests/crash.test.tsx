import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "@/router";
import { openScreen } from "./helpers/screen";

function Broken(): never {
  throw new Error("secret internal detail");
}

describe("the crash screen", () => {
  beforeEach(() => {
    // React and React Router report the crash there.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** The app's own routes, with one more screen that crashes. */
  function crash() {
    const [root, ...rest] = routes;
    expect(rest).toEqual([]);
    const broken = { path: "/broken", element: <Broken /> };
    openScreen("/broken", [
      {
        element: root?.element,
        errorElement: root?.errorElement,
        children: [broken, ...(root?.children ?? [])],
      },
    ]);
  }

  it("shows a plain message, and nothing about the error", () => {
    crash();

    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeTruthy();
    expect(screen.getByText("Reload the page to try again.")).toBeTruthy();
    expect(document.title).toBe("Something went wrong · Palimpsa");
    expect(document.body.textContent).not.toMatch(/secret|Error|\bat /);
  });

  it("reloads the page", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    crash();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(reload).toHaveBeenCalledOnce();
  });
});
