import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/dist/", "**/coverage/", ".superpowers/"]),
  {
    files: ["**/*.{js,cjs,mjs}"],
    // TypeScript catches undefined names in .ts files. Plain JavaScript needs ESLint's core rules.
    extends: [js.configs.recommended, tseslint.configs.strict],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["apps/server/**/*.ts"],
    // Fastify's plugins and hooks must be async, also when they await nothing.
    rules: { "@typescript-eslint/require-await": "off" },
  },
);
