import { describe, expect, it } from "vitest";
import { errorResponseSchema } from "../src/index.js";

describe("errorResponseSchema", () => {
  it("accepts a code and a message", () => {
    const body = { error: { code: "not_found", message: "Not found" } };
    expect(errorResponseSchema.parse(body)).toEqual(body);
  });

  it.each([
    {},
    { error: { code: "not_found" } },
    { error: { code: "not_found", message: "Not found", stack: "…" } },
  ])("refuses %j", (body) => {
    expect(errorResponseSchema.safeParse(body).success).toBe(false);
  });
});
