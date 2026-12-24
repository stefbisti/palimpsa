import { expect, test } from "vitest";
import { captureLogs } from "./helpers/server.js";

test("a long hyphenated text doesn't slow down logging", () => {
  const { logger } = captureLogs();
  const started = performance.now();
  logger.info("a-".repeat(50_000));
  expect(performance.now() - started).toBeLessThan(1_000);
});

test("a request that isn't Fastify's can be logged", () => {
  const { logger, text } = captureLogs();
  logger.info({ req: { method: "GET", url: "/x?key=SECRET123" } }, "hello");
  expect(text()).toContain('"method":"GET"');
  expect(text()).not.toContain("SECRET123");
});
