import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { PgBoss } from "pg-boss";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { createDb } from "../src/db/client.js";
import { createSendEmail, emailSettings } from "../src/modules/email/index.js";
import { loadConfig } from "../src/platform/config.js";
import { createBoss, enqueue, runJobs } from "../src/platform/queue.js";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";
import { captureLogs, testConfig } from "./helpers/server.js";

type Received = { headers: Record<string, unknown>; body: unknown };
type Answer = { status: number; body?: object };

const received: Received[] = [];
let answers: Answer[] = [];
/** Stands in for Brevo. Gives each answer once, then 201. */
const brevo = createServer((request, response) => {
  let text = "";
  request.on("data", (chunk) => (text += String(chunk)));
  request.on("end", () => {
    received.push({ headers: request.headers, body: JSON.parse(text) });
    const { status, body } = answers.shift() ?? { status: 201 };
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body ?? {}));
  });
});

const config = {
  ...testConfig,
  EMAIL_MODE: "brevo" as const,
  BREVO_API_KEY: "SECRET123",
  ALERT_EMAILS: ["one@example.com"],
};
const email = {
  template: "health-alert" as const,
  to: ["one@example.com", "two@example.com"],
  problems: ["The disk at / is 81% full."],
};

let database: Awaited<ReturnType<typeof startTestDatabase>>;
let connection: ReturnType<typeof createDb>;
let boss: PgBoss;
let sendEmail: ReturnType<typeof createSendEmail>;
const logs = captureLogs();
const admin = (sql: string) => queryAs(database.connectionFor("postgres"), sql);

const jobs = () => admin("SELECT state, retry_count FROM pgboss.job");
const eventually = (check: () => Promise<void>) =>
  vi.waitFor(check, { timeout: 15_000, interval: 100 });

beforeAll(async () => {
  brevo.listen(0, "127.0.0.1");
  await once(brevo, "listening");
  const { port } = brevo.address() as AddressInfo;
  sendEmail = createSendEmail(`http://127.0.0.1:${String(port)}/v3/smtp/email`);

  database = await startTestDatabase();
  await admin("UPDATE pgboss.queue SET retry_delay = 0, retry_backoff = false");
  const worker = database.connectionFor("palimpsa_worker");
  connection = createDb(worker);
  boss = createBoss(worker, logs.logger);
  await runJobs([sendEmail], {
    db: connection.db,
    boss,
    config,
    logger: logs.logger,
  });
}, START_TIMEOUT_MS);
afterAll(async () => {
  await boss.stop();
  await connection.close();
  await database.stop();
  brevo.close();
});
afterEach(async () => {
  received.length = 0;
  answers = [];
  await admin("DELETE FROM pgboss.job");
});

test("sends plain text to everyone, with the key only in its header", async () => {
  await enqueue(boss, sendEmail, email);
  await eventually(async () => {
    expect(await jobs()).toMatchObject([{ state: "completed" }]);
  });
  const [{ id } = { id: undefined }] = await admin("SELECT id FROM pgboss.job");
  expect(received).toHaveLength(1);
  expect(received[0]?.headers["api-key"]).toBe("SECRET123");
  expect(received[0]?.body).toEqual({
    sender: { name: "Palimpsa", email: "no-reply@palimpsa.app" },
    to: [{ email: "one@example.com" }, { email: "two@example.com" }],
    subject: expect.stringContaining("palimpsa.test") as unknown,
    textContent: expect.stringContaining(
      "The disk at / is 81% full.",
    ) as unknown,
    headers: { idempotencyKey: id },
  });
}, 20_000);

test.each([500, 429])(
  "Brevo returning %i makes the job retry with the same key",
  async (status) => {
    answers = [{ status }];
    await enqueue(boss, sendEmail, email);
    await eventually(async () => {
      expect(await jobs()).toEqual([{ state: "completed", retry_count: 1 }]);
    });
    expect(received).toHaveLength(2);
    expect(received[1]?.body).toEqual(received[0]?.body);
  },
  20_000,
);

test("Brevo returning 400 fails the job at once", async () => {
  answers = [
    {
      status: 400,
      body: {
        code: "invalid_parameter",
        message: "one@example.com is not valid",
      },
    },
  ];
  await enqueue(boss, sendEmail, email);
  await eventually(async () => {
    expect(await jobs()).toEqual([{ state: "failed", retry_count: 0 }]);
  });
  expect(received).toHaveLength(1);
  expect(logs.text()).toContain("invalid_parameter");
}, 20_000);

test("an email that Brevo already took counts as sent", async () => {
  answers = [
    { status: 500 },
    { status: 400, body: { code: "duplicate_parameter" } },
  ];
  await enqueue(boss, sendEmail, email);
  await eventually(async () => {
    expect(await jobs()).toMatchObject([{ state: "completed" }]);
  });
}, 20_000);

test("EMAIL_MODE=log sends nothing over the network", async () => {
  const fetched = vi.spyOn(globalThis, "fetch");
  try {
    await sendEmail.handler(email, {
      db: connection.db,
      boss,
      config: { ...config, EMAIL_MODE: "log" },
      logger: logs.logger,
      jobId: "00000000-0000-4000-8000-000000000000",
      signal: new AbortController().signal,
    });
    expect(fetched).not.toHaveBeenCalled();
  } finally {
    fetched.mockRestore();
  }
  expect(received).toEqual([]);
  expect(logs.text()).toContain("The disk at / is 81% full.");
});

// Runs last, so it covers what every test above logged.
test("the API key and recipient addresses never appear in the log", () => {
  expect(logs.text()).toContain("send-email");
  expect(logs.text()).not.toContain("SECRET123");
  expect(logs.text()).not.toContain("example.com");
});

test("production needs an EMAIL_MODE, and Brevo needs a key and an address", () => {
  const production = { NODE_ENV: "production", PALIMPSA_DOMAIN: "a.example" };
  const settings = (env: NodeJS.ProcessEnv) => () =>
    emailSettings(loadConfig(env));
  expect(settings(production)).toThrow("EMAIL_MODE");
  expect(settings({ ...production, EMAIL_MODE: "log" })).not.toThrow();
  expect(settings({})).not.toThrow();
  expect(settings({ EMAIL_MODE: "brevo" })).toThrow(
    /BREVO_API_KEY.*ALERT_EMAILS/,
  );
});
