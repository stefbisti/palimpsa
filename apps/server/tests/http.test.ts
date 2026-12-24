import { type AddressInfo, connect } from "node:net";
import { Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { AppError } from "../src/platform/errors.js";
import { buildHttpServer } from "../src/platform/http.js";
import { captureLogs, domain, origin, testConfig } from "./helpers/server.js";

const emptyQuery = z.strictObject({});

const testRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get("/api/v1/status", { schema: { querystring: emptyQuery } }, () => "");
  app.get("/crash", () => {
    throw new Error("db password");
  });
  app.get("/library-error", () => {
    throw Object.assign(new Error("db password"), { statusCode: 404 });
  });
  app.get("/refused", () => {
    throw new AppError(409, "name_taken", "That name is taken");
  });
  app.get("/ip", (request) => ({ ip: request.ip }));
  app.get(
    "/strict",
    { config: { rateLimit: { max: 1, timeWindow: 60_000 } } },
    () => "",
  );
  app.get("/invites/:token", () => "");
  app.get("/log-secrets", (request) => {
    request.log.info({
      DB_APP_PASSWORD: "SECRET123",
      BREVO_API_KEY: "SECRET123",
      apiKey: "SECRET123",
      accessToken: "SECRET123",
      "proxy-authorization": "SECRET123",
      clientSecret: "SECRET123",
      cookie: { session: "SECRET123" },
    });
    request.log.info('GET /x?api_key=a"SECRET123 failed');
    request.log.info("sent Authorization: Bearer SECRET123");
    return "";
  });
  app.get("/log", (request) => {
    request.log.info(
      { headers: { authorization: "SECRET123", cookie: "SECRET123" } },
      "fetching https://example.com/?a=1&key=SECRET123",
    );
    request.log.error(
      Object.assign(new Error("failed /x?token=SECRET123"), {
        token: "SECRET123",
        request: { headers: { "set-cookie": ["SECRET123"] } },
      }),
    );
    return "";
  });
  app.route({
    method: ["POST", "PUT", "PATCH", "DELETE"],
    url: "/change",
    handler: () => "",
  });
  app.post(
    "/echo",
    { schema: { body: z.strictObject({ name: z.string() }) } },
    (request) => request.body,
  );
};

async function start() {
  const logs = captureLogs();
  const app = await buildHttpServer(testConfig, {
    logger: logs.logger,
    routes: [testRoutes],
  });
  return { app, logs };
}

const host = domain;

test("an unknown route is a 404 in the error format", async () => {
  const { app } = await start();
  const response = await app.inject({ url: "/nope", headers: { host } });
  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({
    error: { code: "not_found", message: "Not found" },
  });
});

test.each(["/crash", "/library-error"])(
  "%s reveals nothing about the error, and logs it",
  async (url) => {
    const { app, logs } = await start();
    const response = await app.inject({ url, headers: { host } });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ error: { code: "internal" } });
    expect(response.body).not.toContain("password");
    expect(logs.text()).toContain("db password");
  },
);

test("an AppError reaches the client as it is", async () => {
  const { app } = await start();
  const response = await app.inject({ url: "/refused", headers: { host } });
  expect(response.statusCode).toBe(409);
  expect(response.json()).toEqual({
    error: { code: "name_taken", message: "That name is taken" },
  });
});

test("an unknown query field is refused", async () => {
  const { app } = await start();
  const response = await app.inject({
    url: "/api/v1/status?extra=1",
    headers: { host },
  });
  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({ error: { code: "invalid_request" } });
});

test.each([
  ["broken JSON", "application/json", "{", 400, "invalid_request"],
  ["an unknown field", "application/json", '{"x":1}', 400, "invalid_request"],
  ["an unknown type", "text/csv", "a,b", 415, "unsupported_media_type"],
  [
    "a body over 1 MB",
    "application/json",
    `"${"a".repeat(1_100_000)}"`,
    413,
    "too_large",
  ],
])("%s is refused", async (_name, contentType, payload, status, code) => {
  const { app } = await start();
  const response = await app.inject({
    method: "POST",
    url: "/echo",
    headers: { host, origin, "content-type": contentType },
    payload,
  });
  expect(response.statusCode).toBe(status);
  expect(response.json()).toMatchObject({ error: { code } });
});

test("a malformed address is refused in the error format", async () => {
  const { app } = await start();
  const response = await app.inject({ url: "/%zz", headers: { host } });
  expect(response.statusCode).toBe(400);
  expect(response.json()).toEqual({
    error: { code: "invalid_request", message: "Invalid request" },
  });
});

test.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
  "%s needs our own origin",
  async (method) => {
    const { app } = await start();
    const response = await app.inject({
      method,
      url: "/change",
      headers: { host },
    });
    expect(response.statusCode).toBe(403);
  },
);

test.each([
  ["another site", "https://evil.example"],
  ["a subdomain", `https://nobody.${domain}`],
  ["plain http", `http://${domain}`],
  ["no origin", undefined],
])("a POST from %s is refused", async (_name, badOrigin) => {
  const { app } = await start();
  const response = await app.inject({
    method: "POST",
    url: "/echo",
    headers: { host, ...(badOrigin && { origin: badOrigin }) },
    payload: { name: "a" },
  });
  expect(response.statusCode).toBe(403);
  expect(response.json()).toMatchObject({ error: { code: "bad_origin" } });
});

test("a POST from our own site reaches the handler", async () => {
  const { app } = await start();
  const response = await app.inject({
    method: "POST",
    url: "/echo",
    headers: { host, origin },
    payload: { name: "a" },
  });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({ name: "a" });
});

test.each([
  ["GET", "/", `nobody.${domain}`],
  ["GET", "/api/v1/status", `nobody.${domain}`],
  ["POST", "/echo", `nobody.${domain}`],
  ["POST", "/nope", `nobody.${domain}`],
  ["GET", "/healthz", `nobody.${domain}`],
  ["GET", "/api/v1/status", "other.example"],
  ["GET", "/api/v1/status", "localhost"],
])("%s %s on host %s is a plain 404 page", async (method, url, otherHost) => {
  const { app } = await start();
  const response = await app.inject({
    method: method as "GET" | "POST",
    url,
    headers: { host: otherHost },
  });
  expect(response.statusCode).toBe(404);
  expect(response.headers["content-type"]).toBe("text/html; charset=utf-8");
  expect(response.headers["set-cookie"]).toBeUndefined();
  expect(response.headers["x-content-type-options"]).toBe("nosniff");
});

test("the main host also works with a port", async () => {
  const { app } = await start();
  const response = await app.inject({
    url: "/api/v1/status",
    headers: { host: `${domain}:8443` },
  });
  expect(response.statusCode).toBe(200);
});

test.each(["127.0.0.1:3000", "localhost:3000", "[::1]:3000"])(
  "GET /healthz on %s is 204",
  async (localHost) => {
    const { app } = await start();
    const response = await app.inject({
      url: "/healthz",
      headers: { host: localHost },
    });
    expect(response.statusCode).toBe(204);
    expect(response.body).toBe("");
  },
);

test("responses carry the strict headers of §9.3", async () => {
  const { app } = await start();
  const { headers } = await app.inject({
    url: "/api/v1/status",
    headers: { host },
  });
  expect(headers["content-security-policy"]).toBe(
    "default-src 'none';frame-ancestors 'none'",
  );
  expect(headers["strict-transport-security"]).toBe(
    "max-age=63072000; includeSubDomains; preload",
  );
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
});

test.each([
  ["a route", domain, "/api/v1/status", 200],
  ["unknown addresses", domain, "/nope", 404],
  ["other hosts", `nobody.${domain}`, "/", 404],
])(
  "%s: 300 requests a minute per IP address",
  async (_name, limitedHost, url, status) => {
    const { app } = await start();
    const send = (remoteAddress: string) =>
      app.inject({ url, remoteAddress, headers: { host: limitedHost } });

    for (let i = 0; i < 300; i++) {
      expect((await send("203.0.113.1")).statusCode).toBe(status);
    }
    const refused = await send("203.0.113.1");
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({ error: { code: "rate_limited" } });
    expect((await send("203.0.113.2")).statusCode).toBe(status);
  },
);

test.each(["/echo", "/nope"])(
  "a POST to %s refused for its origin counts towards the limit",
  async (url) => {
    const { app } = await start();
    const send = () => app.inject({ method: "POST", url, headers: { host } });
    for (let i = 0; i < 300; i++) {
      expect((await send()).statusCode).toBe(403);
    }
    expect((await send()).statusCode).toBe(429);
  },
);

test("one IPv6 /64 network shares a limit", async () => {
  const { app } = await start();
  const send = (remoteAddress: string) =>
    app.inject({ url: "/strict", remoteAddress, headers: { host } });
  expect((await send("2001:db8:0:1::1")).statusCode).toBe(200);
  expect((await send("2001:db8:0:1:ffff::2")).statusCode).toBe(429);
  expect((await send("2001:db8:0:2::1")).statusCode).toBe(200);
});

test("X-Forwarded-For counts only from the edge network", async () => {
  const { app } = await start();
  const ipSeenFor = async (remoteAddress: string, forwarded: string) => {
    const response = await app.inject({
      url: "/ip",
      remoteAddress,
      headers: { host, "x-forwarded-for": forwarded },
    });
    return response.json<{ ip: string }>().ip;
  };
  expect(await ipSeenFor("172.30.0.5", "203.0.113.9")).toBe("203.0.113.9");
  // A client can put anything in front; only the address Caddy added counts.
  expect(await ipSeenFor("172.30.0.5", "1.1.1.1, 203.0.113.9")).toBe(
    "203.0.113.9",
  );
  expect(await ipSeenFor("198.51.100.7", "203.0.113.9")).toBe("198.51.100.7");
});

test.each([
  ["an unknown address", "/x?key=SECRET123"],
  ["a refused query", "/api/v1/status?token=SECRET123"],
  ["an encoded name", "/x?%6bey=SECRET123"],
  ["a malformed address", "/%zz?key=SECRET123"],
  ["a token in the path", "/invites/SECRET123"],
  ["a token before an extra slash", "/invites/SECRET123/"],
  ["a token in a malformed address", "/invites/SECRET123%zz"],
  ["values logged by our own code", "/log"],
  ["other names for secrets", "/log-secrets"],
])("logs never contain secrets: %s", async (_name, url) => {
  const { app, logs } = await start();
  await app.inject({
    url,
    headers: { host, authorization: "Bearer SECRET123", cookie: "a=SECRET123" },
  });
  expect(logs.text()).toContain('"method":"GET"');
  expect(logs.text()).not.toContain("SECRET123");
  for (const line of logs.text().trim().split("\n")) {
    expect(() => JSON.parse(line) as unknown).not.toThrow();
  }
});

test("our own failure while reading an upload is logged as an error", async () => {
  const logs = captureLogs();
  const app = await buildHttpServer(testConfig, {
    logger: logs.logger,
    routes: [
      async (routes) => {
        routes.addContentTypeParser("image/png", (_request, _body, done) => {
          done(null);
        });
        routes.post("/upload", async (request) => {
          const brokenStorage = new Writable({
            write(_chunk, _encoding, done) {
              done(new Error("storage is down"));
            },
          });
          await pipeline(request.raw, brokenStorage);
        });
      },
    ],
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  const socket = connect(
    (app.server.address() as AddressInfo).port,
    "127.0.0.1",
  );
  socket.on("error", () => {}); // the server may cut the connection
  socket.write(
    `POST /upload HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${origin}\r\n` +
      "Content-Type: image/png\r\nContent-Length: 5\r\n\r\nhello",
  );
  await vi.waitUntil(() => logs.text().includes("request completed"));
  socket.destroy();
  await app.close();
  expect(logs.text()).toContain("storage is down");
  expect(logs.text()).toContain('"statusCode":500');
});

test("a visitor who leaves during an upload isn't logged as our error", async () => {
  const { app, logs } = await start();
  await app.listen({ host: "127.0.0.1", port: 0 });
  const socket = connect(
    (app.server.address() as AddressInfo).port,
    "127.0.0.1",
  );
  socket.write(
    `POST /echo HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${origin}\r\n` +
      'Content-Type: application/json\r\nContent-Length: 50\r\n\r\n{"na',
  );
  await vi.waitUntil(() => logs.text().includes("incoming request"));
  socket.destroy();
  await vi.waitUntil(() => logs.text().includes("the visitor left"));
  await app.close();
  expect(logs.text()).not.toContain('"level":50');
});
