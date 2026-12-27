import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Config } from "../platform/config.js";
import * as schema from "./schema.js";

/** Separate fields, never a URL: a password can hold any character. */
export type DbConnection = {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
};

export type Database = NodePgDatabase<typeof schema>;

/** With `queryTimeoutMs`, PostgreSQL ends a query that takes longer. */
export function createDb(
  connection: DbConnection,
  { queryTimeoutMs }: { queryTimeoutMs?: number } = {},
): {
  db: Database;
  close: () => Promise<void>;
} {
  // Otherwise a server that never answers keeps a service waiting for minutes.
  const pool = new Pool({
    ...connection,
    connectionTimeoutMillis: 10_000,
    ...(queryTimeoutMs !== undefined && {
      statement_timeout: queryTimeoutMs,
      // Only for a server that no longer answers. This one just stops waiting,
      // so if it came first, a transaction would stay open on the connection.
      query_timeout: queryTimeoutMs + 500,
    }),
  });
  // Without these listeners, a lost connection would end the process. The pool
  // only listens to idle ones itself. The query that needs it still fails.
  pool.on("error", () => undefined);
  pool.on("connect", (client) => client.on("error", () => undefined));
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}

/** The connection of the service that runs, from its own configuration. */
export function databaseConnection(config: Config): DbConnection {
  const {
    DATABASE_HOST: host,
    DATABASE_PORT: port,
    DATABASE_NAME: database,
    DATABASE_USER: user,
    DATABASE_PASSWORD: password,
  } = config;
  if (host === undefined || user === undefined || password === undefined) {
    const required = {
      DATABASE_HOST: host,
      DATABASE_USER: user,
      DATABASE_PASSWORD: password,
    };
    const missing = Object.entries(required)
      .filter(([, value]) => value === undefined)
      .map(([name]) => name);
    throw new Error(`Invalid configuration. Missing: ${missing.join(", ")}`);
  }
  return { host, port, database, user, password };
}
