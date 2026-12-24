import { spawn } from "node:child_process";
import { once } from "node:events";
import { type AddressInfo, createServer } from "node:net";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { domain } from "./helpers/server.js";

async function freePort(): Promise<number> {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, "close");
  return port;
}

// Windows ends a process on SIGTERM without telling it. Servers run on Linux.
test.skipIf(process.platform === "win32").each(["app", "collab"])(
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
