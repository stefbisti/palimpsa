import { defineConfig } from "drizzle-kit";

/** Only for `db:generate`, which compares files and needs no database. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
});
