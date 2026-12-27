import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Claude's hooks run without dependencies, so their tests use node --test.
    projects: [
      {
        test: {
          name: "server",
          include: ["apps/server/**/*.{test,spec}.{ts,tsx}"],
        },
      },
      {
        test: {
          name: "shared",
          include: ["packages/**/*.{test,spec}.{ts,tsx}"],
        },
      },
      "apps/web",
    ],
  },
});
