import { QueryCache, QueryClient } from "@tanstack/react-query";

/** How every screen's queries behave. */
export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      // A query keeps its data when a later request fails. That's right when
      // the server is down, but not when the thing was deleted or made private.
      onError: ({ code }, query) => {
        if (code === "not_found") query.setState({ data: undefined });
      },
    }),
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
