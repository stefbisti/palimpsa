import { expect, test } from "vitest";
import { statusResponseSchema } from "../src/index.js";

test("accepts a valid status", () => {
  const value = { status: "ok", version: "dev" };
  expect(statusResponseSchema.parse(value)).toEqual(value);
});

test("rejects unknown fields", () => {
  const value = { status: "ok", version: "dev", secret: "x" };
  expect(statusResponseSchema.safeParse(value).success).toBe(false);
});
