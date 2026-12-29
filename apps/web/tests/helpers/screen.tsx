import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import {
  createMemoryRouter,
  type RouteObject,
  RouterProvider,
} from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "@/lib/query-client";
import { routes } from "@/router";

/**
 * Opens an address in the app. `queries` tells how its requests went. A failed
 * request isn't tried again, so tests don't have to wait.
 */
export function openScreen(address: string, screens: RouteObject[] = routes) {
  // jsdom has no scrolling.
  vi.stubGlobal("scrollTo", vi.fn());
  const queries = createQueryClient();
  const { queries: defaults } = queries.getDefaultOptions();
  queries.setDefaultOptions({ queries: { ...defaults, retry: false } });
  render(
    <QueryClientProvider client={queries}>
      <RouterProvider
        router={createMemoryRouter(screens, { initialEntries: [address] })}
      />
    </QueryClientProvider>,
  );
  return { queries };
}

/** Makes the server give this answer to every request. */
export function serverAnswers(body: unknown, status = 200) {
  const fetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(Response.json(body, { status })),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Makes every request fail, as when the server is down. */
export function serverIsDown() {
  vi.stubGlobal("fetch", () =>
    Promise.reject(new TypeError("Failed to fetch")),
  );
}
