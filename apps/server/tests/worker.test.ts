import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { createWorker } from "../src/worker.js";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";
import { captureLogs, testConfig } from "./helpers/server.js";

let database: Awaited<ReturnType<typeof startTestDatabase>>;
let config: typeof testConfig;

beforeAll(async () => {
  database = await startTestDatabase();
  const { host, port, user, password } =
    database.connectionFor("palimpsa_worker");
  config = {
    ...testConfig,
    DATABASE_HOST: host,
    DATABASE_PORT: port,
    DATABASE_USER: user,
    DATABASE_PASSWORD: password,
    ALERT_EMAILS: ["one@example.com"],
  };
}, START_TIMEOUT_MS);
afterAll(async () => {
  await database.stop();
});

test("answers its health check, runs a check that emails, and stops", async () => {
  const logs = captureLogs();
  const worker = createWorker(config, logs.logger);
  worker.server.listen(0, "127.0.0.1");
  await once(worker.server, "listening");
  const { port } = worker.server.address() as AddressInfo;
  const get = async (path: string) =>
    (await fetch(`http://127.0.0.1:${String(port)}${path}`)).status;

  expect(await get("/healthz")).toBe(503);
  await worker.start();
  try {
    expect(await get("/healthz")).toBe(204);
    expect(await get("/")).toBe(404);

    // There's no backup yet, so the check queues an email, which is logged.
    await worker.boss.send("check-health", {});
    await vi.waitFor(
      () => {
        expect(logs.text()).toContain("email not sent");
      },
      { timeout: 15_000, interval: 100 },
    );
    expect(await worker.boss.getSchedules()).toMatchObject([
      { name: "check-health", cron: "*/15 * * * *" },
    ]);

    await worker.boss.stop();
    expect(await get("/healthz")).toBe(503);
  } finally {
    await worker.close();
  }
  expect(logs.text()).not.toMatch(/"level":(50|60)/);
}, 30_000);

test("refuses to start with a disk it can't measure", async () => {
  const worker = createWorker(
    { ...config, DISK_PATHS: ["/not-there"] },
    captureLogs().logger,
  );
  await expect(worker.start()).rejects.toThrow("/not-there");
  await worker.close();
});

test("refuses to start without the database settings", () => {
  expect(() => createWorker(testConfig, captureLogs().logger)).toThrow(
    "DATABASE_HOST",
  );
});

test("migrations create every queue, with 5 tries", async () => {
  expect(
    await queryAs(
      database.connectionFor("postgres"),
      `SELECT name, retry_limit, retry_backoff FROM pgboss.queue
       WHERE name NOT LIKE '\\_\\_pgboss%' ORDER BY name`,
    ),
  ).toEqual([
    { name: "check-health", retry_limit: 4, retry_backoff: true },
    { name: "send-email", retry_limit: 4, retry_backoff: true },
  ]);
});
