import { spawn } from "node:child_process";
import { once } from "node:events";
import { type AddressInfo, createServer } from "node:net";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { startTestDatabase, START_TIMEOUT_MS } from "./helpers/database.js";
import { domain } from "./helpers/server.js";

let database: Awaited<ReturnType<typeof startTestDatabase>>;
beforeAll(async () => {
  database = await startTestDatabase();
}, START_TIMEOUT_MS);
afterAll(async () => {
  await database.stop();
});

/** Only the worker uses these yet. */
function databaseEnv() {
  const { host, port, user, password } =
    database.connectionFor("palimpsa_worker");
  return {
    DATABASE_HOST: host,
    DATABASE_PORT: String(port),
    DATABASE_USER: user,
    DATABASE_PASSWORD: password,
    EMAIL_MODE: "log",
  };
}

async function freePort(): Promise<number> {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, "close");
  return port;
}

// Windows ends a process on SIGTERM without telling it. Servers run on Linux.
test.skipIf(process.platform === "win32").each(["app", "collab", "worker"])(
  "%s starts, and stops cleanly on SIGTERM",
  async (name) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", join(import.meta.dirname, `../src/${name}.ts`)],
      {
        cwd: import.meta.dirname,
        env: {
          ...process.env,
          NODE_ENV: "production",
          PALIMPSA_DOMAIN: domain,
          PORT: String(await freePort()),
          ...databaseEnv(),
        },
      },
    );
    try {
      let output = "";
      child.stdout.on("data", (chunk) => (output += String(chunk)));
      child.stderr.on("data", (chunk) => (output += String(chunk)));
      await vi.waitFor(
        () => {
          expect(output).toMatch(/listening/i);
        },
        { timeout: 10_000 },
      );
      child.kill("SIGTERM");
      expect(await once(child, "exit")).toEqual([0, null]);
    } finally {
      child.kill("SIGKILL");
    }
  },
  20_000,
);
