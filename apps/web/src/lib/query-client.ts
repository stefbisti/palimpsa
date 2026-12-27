import { QueryClient } from "@tanstack/react-query";

/** How every screen's queries behave. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Offline, report an error. By default a query waits and stays loading.
        networkMode: "always",
        refetchOnReconnect: true,
        // The server's refusals stay the same, so only try again without one.
        retry: (failures, { code }) => code === "unreachable" && failures < 3,
      },
    },
  });
}
