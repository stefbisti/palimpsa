import { once } from "node:events";
import { Agent, createServer, type IncomingMessage, request } from "node:http";
import { type AddressInfo, connect } from "node:net";
import { text } from "node:stream/consumers";
import { setTimeout } from "node:timers/promises";
import { expect, test, vi } from "vitest";
import { buildHttpServer } from "../src/platform/http.js";
import { createShutdown } from "../src/platform/shutdown.js";
import { captureLogs, domain, testConfig } from "./helpers/server.js";

const { logger } = captureLogs();

test("finishes requests on a kept-alive connection, then exits at once", async () => {
  const received = Promise.withResolvers<null>();
  const finish = Promise.withResolvers<null>();
  const app = await buildHttpServer(testConfig, {
    logger,
    routes: [
      async (routes) => {
        routes.get("/slow", async () => {
          received.resolve(null);
          await finish.promise;
          return "done";
        });
      },
    ],
  });
  const exit = vi.fn();
  const shutdown = createShutdown({
    logger,
    exit,
    server: app.server,
    close: () => app.close(),
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.server.address() as AddressInfo;

  // One connection, reused, as Caddy does.
  const agent = new Agent({ keepAlive: true, maxSockets: 1 });
  const get = async (path: string) => {
    const outgoing = request({
      agent,
      host: "127.0.0.1",
      port,
      path,
      headers: { host: domain },
    }).end();
    const [response] = (await once(outgoing, "response")) as [
      NodeJS.ReadableStream,
    ];
    return text(response);
  };
  const slow = get("/slow");
  await received.promise;

  const started = Date.now();
  const stopped = shutdown();
  // The connection must be busy at the moment the server starts closing.
  await vi.waitUntil(() => !app.server.listening);
  expect(exit).not.toHaveBeenCalled();
  finish.resolve(null);

  expect(await slow).toBe("done");
  await stopped;
  agent.destroy();
  expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  expect(Date.now() - started).toBeLessThan(2_000);
}, 15_000);

test("a slow reader still gets a whole large answer", async () => {
  const size = 5_000_000;
  const server = createServer((_request, response) => {
    response.end("a".repeat(size));
  });
  const exit = vi.fn();
  const shutdown = createShutdown({
    logger,
    exit,
    server,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
      }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const { port } = server.address() as AddressInfo;
  const outgoing = request({ host: "127.0.0.1", port }).end();
  const [response] = (await once(outgoing, "response")) as [IncomingMessage];
  const stopped = shutdown();
  await setTimeout(300); // several sweeps pass before the client reads on
  expect(await text(response)).toHaveLength(size);
  await stopped;
  expect(exit).toHaveBeenCalledExactlyOnceWith(0);
});

test("answers a request that arrives on an open connection while stopping", async () => {
  const received = Promise.withResolvers<null>();
  const finish = Promise.withResolvers<null>();
  const app = await buildHttpServer(testConfig, {
    logger,
    routes: [
      async (routes) => {
        routes.get("/slow", async () => {
          received.resolve(null);
          await finish.promise;
          return "slow";
        });
        routes.get("/late", () => {
          finish.resolve(null);
          return "late";
        });
      },
    ],
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.server.address() as AddressInfo;
  const socket = connect(port, "127.0.0.1");
  const get = (path: string) =>
    socket.write(`GET ${path} HTTP/1.1\r\nHost: ${domain}\r\n\r\n`);

  get("/slow");
  await received.promise;
  const stopped = app.close();
  await vi.waitUntil(() => !app.server.listening);
  get("/late");

  void setTimeout(500).then(() => {
    finish.resolve(null);
  });
  const answers = await text(socket);
  await stopped;
  expect(answers).toContain("late");
  expect(answers).not.toContain("503");
});

test("exits within 10 seconds when a request never ends", async () => {
  vi.useFakeTimers();
  try {
    const exit = vi.fn();
    void createShutdown({
      logger,
      exit,
      server: createServer(),
      close: () => new Promise(() => {}),
    })();
    await vi.advanceTimersByTimeAsync(9_500);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  } finally {
    vi.useRealTimers();
  }
});

test("exits with an error when closing fails", async () => {
  const exit = vi.fn();
  await createShutdown({
    logger,
    exit,
    server: createServer(),
    close: () => Promise.reject(new Error("stuck")),
  })();
  expect(exit).toHaveBeenCalledExactlyOnceWith(1);
});

test("a second signal doesn't close twice", async () => {
  const close = vi.fn(() => Promise.resolve());
  const shutdown = createShutdown({
    logger,
    exit: vi.fn(),
    server: createServer(),
    close,
  });
  await Promise.all([shutdown(), shutdown()]);
  expect(close).toHaveBeenCalledOnce();
});
