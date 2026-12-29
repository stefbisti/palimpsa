// @vitest-environment node
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServer as createVite, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apiProxy } from "../dev-proxy.ts";

/** The server answers only its own host and origin, so the proxy sets both. */
describe("the dev server's proxy", () => {
  let api: Server;
  let vite: ViteDevServer;
  let devAddress: string;

  beforeAll(async () => {
    api = createServer((request, response) => {
      response.end(JSON.stringify(request.headers));
    });
    await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));
    const { port } = api.address() as AddressInfo;
    vite = await createVite({
      configFile: false,
      logLevel: "silent",
      optimizeDeps: { noDiscovery: true },
      server: {
        host: "127.0.0.1",
        port: 0,
        ws: false,
        proxy: apiProxy(`http://127.0.0.1:${String(port)}`),
      },
    });
    await vite.listen();
    const dev = vite.httpServer?.address() as AddressInfo;
    devAddress = `http://127.0.0.1:${String(dev.port)}`;
  });

  afterAll(async () => {
    await vite.close();
    api.close();
  });

  it("passes on only addresses under /api/", async () => {
    // A note can be called "apiary".
    const answer = await fetch(`${devAddress}/apiary`);
    expect(await answer.text()).not.toContain("palimpsa.localhost");
  });

  async function received(headers: Record<string, string> = {}) {
    const answer = await fetch(`${devAddress}/api/v1/thing`, {
      method: "POST",
      headers,
    });
    return (await answer.json()) as IncomingHttpHeaders;
  }

  it("asks for the main host, and adds no origin", async () => {
    const headers = await received();
    expect(headers.host).toBe("palimpsa.localhost:8443");
    expect(headers.origin).toBeUndefined();
  });

  it("turns its own origin into the main one", async () => {
    const headers = await received({ origin: devAddress });
    expect(headers.origin).toBe("https://palimpsa.localhost:8443");
  });

  it("leaves another site's origin alone, so the server refuses it", async () => {
    const headers = await received({ origin: "https://evil.example" });
    expect(headers.origin).toBe("https://evil.example");
  });
});
