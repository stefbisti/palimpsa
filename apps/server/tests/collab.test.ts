import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { connect } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createCollabServer } from "../src/collab.js";
import { captureLogs, domain, testConfig } from "./helpers/server.js";

const server = createCollabServer(testConfig, captureLogs().logger);
let port: number;

beforeAll(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.close();
});

const request = (path: string, init?: RequestInit) =>
  fetch(`http://127.0.0.1:${String(port)}${path}`, init);

test("health is 204", async () => {
  const response = await request("/collab/health");
  expect(response.status).toBe(204);
});

test.each([
  ["GET", "/collab"],
  ["GET", "/"],
  ["POST", "/collab/health"],
])("%s %s is 404 in the error format", async (method, path) => {
  const response = await request(path, { method });
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({
    error: { code: "not_found", message: "Not found" },
  });
});

test.each(["/collab", "/collab/health"])(
  "a websocket upgrade on %s is refused",
  async (path) => {
    const socket = connect(port, "127.0.0.1");
    socket.write(
      [
        `GET ${path} HTTP/1.1`,
        `Host: ${domain}`,
        `Origin: https://${domain}`,
        "Connection: Upgrade",
        "Upgrade: websocket",
        "Sec-WebSocket-Version: 13",
        `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`,
        "",
        "",
      ].join("\r\n"),
    );
    let answer = "";
    for await (const chunk of socket) answer += String(chunk);
    expect(answer).toMatch(/^HTTP\/1\.1 404 /);
  },
);
