import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { routes } from "@/router";

/** Opens an address in the app. `queries` tells how its requests went. */
export function openScreen(address: string) {
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queries}>
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: [address] })}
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
