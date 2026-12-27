import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Claude's hooks run without dependencies, so their tests use node --test.
    projects: [
      { test: { name: "server", include: ["apps/server/tests/**/*.test.ts"] } },
      { test: { name: "shared", include: ["packages/**/tests/**/*.test.ts"] } },
      "apps/web",
    ],
  },
});
