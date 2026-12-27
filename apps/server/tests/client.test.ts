import { once } from "node:events";
import { type AddressInfo, createServer } from "node:net";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createDb, databaseConnection } from "../src/db/client.js";
import { backupRun, setting } from "../src/db/schema.js";
import { loadConfig } from "../src/platform/config.js";
import {
  queryAs,
  startTestDatabase,
  START_TIMEOUT_MS,
} from "./helpers/database.js";

let database: Awaited<ReturnType<typeof startTestDatabase>>;
beforeAll(async () => {
  database = await startTestDatabase();
}, START_TIMEOUT_MS);
afterAll(async () => {
  await database.stop();
});

test("fills in when a setting changed", async () => {
  const { db, close } = createDb(database.connectionFor("palimpsa_app"));
  try {
    await db.insert(setting).values({ key: "pause", value: { open: false } });
    const [row] = await db.select().from(setting);
    expect(row).toMatchObject({ key: "pause", value: { open: false } });
    expect(row?.updatedAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
  } finally {
    await close();
  }
});

test("refuses an unknown kind of backup", async () => {
  const { db, close } = createDb(database.connectionFor("postgres"));
  try {
    for (const kind of ["full", "incr", "images"] as const) {
      await db.insert(backupRun).values({ kind });
    }
    await expect(
      db.execute(sql`INSERT INTO backup_run (kind) VALUES ('other')`),
    ).rejects.toMatchObject({ cause: { code: "23514" } });
  } finally {
    await close();
  }
});

test("survives a lost connection", async () => {
  const { db, close } = createDb(database.connectionFor("palimpsa_app"));
  try {
    await db.execute(sql`SELECT 1`);
    await queryAs(
      database.connectionFor("postgres"),
      `SELECT pg_terminate_backend(pid, 5000) FROM pg_stat_activity
       WHERE usename = 'palimpsa_app'`,
    );
    // Give the pool a moment to hear about it.
    await new Promise((resolve) => setTimeout(resolve, 200));
    await db.execute(sql`SELECT 1`);
  } finally {
    await close();
  }
});

test("survives losing the connection inside a transaction", async () => {
  const { db, close } = createDb(database.connectionFor("palimpsa_app"));
  try {
    const transaction = db.transaction(async (tx) => {
      const { rows } = await tx.execute(sql`SELECT pg_backend_pid() AS pid`);
      await queryAs(
        database.connectionFor("postgres"),
        "SELECT pg_terminate_backend($1, 5000)",
        [rows[0]?.pid],
      );
      // Give the connection a moment to hear about it.
      await new Promise((resolve) => setTimeout(resolve, 200));
      await tx.execute(sql`SELECT 1`);
    });
    await expect(transaction).rejects.toThrow();
    await db.execute(sql`SELECT 1`);
  } finally {
    await close();
  }
});

test("builds the connection from separate config fields", () => {
  const config = loadConfig({
    DATABASE_HOST: "db.example",
    DATABASE_USER: "palimpsa_app",
    DATABASE_PASSWORD: "p@ss:/word",
  });
  expect(databaseConnection(config)).toEqual({
    host: "db.example",
    port: 5432,
    database: "palimpsa",
    user: "palimpsa_app",
    password: "p@ss:/word",
  });
});

test("names every missing database field", () => {
  expect(() => databaseConnection(loadConfig({}))).toThrow(
    "DATABASE_HOST, DATABASE_USER, DATABASE_PASSWORD",
  );
});

test("queries that hang give their connections back", async () => {
  const blocker = createDb(database.connectionFor("postgres"));
  const { db, close } = createDb(database.connectionFor("palimpsa_worker"), {
    queryTimeoutMs: 300,
  });
  try {
    await blocker.db.transaction(async (tx) => {
      await tx.execute("LOCK TABLE backup_run");
      // As many as the pool has connections.
      const hanging = Array.from({ length: 10 }, () =>
        db.select().from(backupRun).execute(),
      );
      const results = await Promise.allSettled(hanging);
      expect(results.every(({ status }) => status === "rejected")).toBe(true);
      await db.execute("SELECT 1");
    });
  } finally {
    await close();
    await blocker.close();
  }
});

test("a transaction that hangs doesn't swallow what is written next", async () => {
  const { db, close } = createDb(database.connectionFor("palimpsa_app"), {
    queryTimeoutMs: 300,
  });
  try {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute("SELECT pg_sleep(3)");
      }),
    ).rejects.toThrow();
    await db.insert(setting).values({ key: "after", value: true });
  } finally {
    await close();
  }
  expect(
    await queryAs(
      database.connectionFor("palimpsa_app"),
      "SELECT value FROM setting WHERE key = 'after'",
    ),
  ).toEqual([{ value: true }]);
});

test("gives up on a server that accepts connections but never answers", async () => {
  const silent = createServer().listen(0, "127.0.0.1");
  await once(silent, "listening");
  const { port } = silent.address() as AddressInfo;
  const { db, close } = createDb({
    ...database.connectionFor("palimpsa_worker"),
    host: "127.0.0.1",
    port,
  });
  try {
    await expect(db.execute("SELECT 1")).rejects.toThrow();
  } finally {
    await close();
    silent.close();
  }
}, 13_000);
