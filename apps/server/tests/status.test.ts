import { expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { captureLogs, domain, testConfig } from "./helpers/server.js";

test("GET /api/v1/status returns ok and the version", async () => {
  const app = await createApp(testConfig, captureLogs().logger);
  const response = await app.inject({
    url: "/api/v1/status",
    headers: { host: domain },
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ status: "ok", version: "test" });
});

test("an unknown query field is refused", async () => {
  const app = await createApp(testConfig, captureLogs().logger);
  const response = await app.inject({
    url: "/api/v1/status?extra=1",
    headers: { host: domain },
  });
  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ error: { code: "invalid_request" } });
});
