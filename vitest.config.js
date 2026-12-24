import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Claude's hooks run without dependencies, so their tests use node --test.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
