import type { ProxyOptions } from "vite";

const MAIN_HOST = "palimpsa.localhost:8443";

/** Passes `/api/…` to the server, which answers only its main host. */
export function apiProxy(target: string): Record<string, ProxyOptions> {
  return {
    // A pattern, because "/api" would also catch a note called "apiary".
    "^/api/": {
      target,
      headers: { host: MAIN_HOST },
      configure: (proxy) => {
        proxy.on("proxyReq", (proxied, request) => {
          // Another site's origin stays, so the server still refuses it.
          const { origin, host } = request.headers;
          if (origin !== undefined && origin === `http://${host ?? ""}`) {
            proxied.setHeader("origin", `https://${MAIN_HOST}`);
          }
        });
      },
    },
  };
}
