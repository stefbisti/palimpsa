import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { apiProxy } from "./dev-proxy.ts";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `@/` comes from tsconfig.json, so there is one place that defines it.
  resolve: { tsconfigPaths: true },
  // The security policy blocks the data addresses Vite makes of small files.
  build: { assetsInlineLimit: 0 },
  // Not `localhost`, which can mean IPv6. The server listens on IPv4.
  server: { proxy: apiProxy("http://127.0.0.1:3000") },
  test: { name: "web", environment: "jsdom" },
});
