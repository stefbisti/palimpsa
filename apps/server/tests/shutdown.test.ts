import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, vi } from "vitest";
import { createShutdown } from "../src/platform/shutdown.js";
import { captureLogs } from "./helpers/server.js";

const { logger } = captureLogs();

test("finishes open requests, then exits cleanly", async () => {
  let finish = () => {};
  const server = createServer((_request, response) => {
    finish = () => response.end("done");
    server.emit("test-received");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;

  const received = once(server, "test-received");
  const response = fetch(url).then((r) => r.text());
  await received;

  const exit = vi.fn();
  const stopped = createShutdown({
    logger,
    exit,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  })();
  expect(exit).not.toHaveBeenCalled();
  finish();

  expect(await response).toBe("done");
  await stopped;
  expect(exit).toHaveBeenCalledExactlyOnceWith(0);
});

test("exits within 10 seconds when a request never ends", async () => {
  vi.useFakeTimers();
  try {
    const exit = vi.fn();
    void createShutdown({ logger, exit, close: () => new Promise(() => {}) })();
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
    close: () => Promise.reject(new Error("stuck")),
  })();
  expect(exit).toHaveBeenCalledExactlyOnceWith(1);
});

test("a second signal doesn't close twice", async () => {
  const close = vi.fn(() => Promise.resolve());
  const shutdown = createShutdown({ logger, exit: vi.fn(), close });
  await Promise.all([shutdown(), shutdown()]);
  expect(close).toHaveBeenCalledOnce();
});
