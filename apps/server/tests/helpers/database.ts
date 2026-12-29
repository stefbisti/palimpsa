import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Client } from "pg";
import type { DbConnection } from "../../src/db/client.js";
import { runMigrations } from "../../src/migrate.js";

const image =
  "postgres:19.0-trixie@sha256:a3b48114862b375a73475637947e96ac529f8833eb805f85e9b3c7257e5f03e8";

/** Starting takes about two seconds. The first time, Docker downloads the image. */
export const START_TIMEOUT_MS = 120_000;

/** One is hard to quote, to prove that passwords are never joined into SQL. */
export const testPasswords = {
  app: `app'; DROP TABLE setting; -- "\\ $1 %L`,
  collab: "collab-password",
  worker: "worker-password",
  migrate: "migrate-password",
};

/** A real, empty PostgreSQL in a container, with extra options if needed. */
export async function startPostgres(options: string[] = []) {
  const container = await new PostgreSqlContainer(image)
    .withDatabase("palimpsa")
    .withUsername("postgres")
    .withPassword("admin-password")
    .withCommand(["postgres", ...options])
    .start();

  /** `postgres` is the admin. The others exist once migrations have run. */
  const connectionFor = (role: string): DbConnection => {
    const service = role.replace(/^palimpsa_/, "");
    const password =
      role === "postgres"
        ? "admin-password"
        : testPasswords[service as keyof typeof testPasswords];
    return {
      host: container.getHost(),
      port: container.getPort(),
      database: "palimpsa",
      user: role,
      password,
    };
  };

  return {
    connectionFor,
    /** Runs a command inside the container and returns what it printed. */
    exec: async (command: string[]): Promise<string> => {
      const { exitCode, output } = await container.exec(command);
      if (exitCode !== 0) throw new Error(output);
      return output;
    },
    /** What PostgreSQL logged, up to the line that contains `marker`. */
    logUntil: async (marker: string): Promise<string> => {
      let text = "";
      for await (const chunk of await container.logs()) {
        text += String(chunk);
        if (text.includes(marker)) break;
      }
      return text;
    },
    stop: async (): Promise<void> => {
      await container.stop();
    },
  };
}

/** A real PostgreSQL with every migration, user and grant in place. */
export async function startTestDatabase() {
  const { connectionFor, exec, stop } = await startPostgres();
  try {
    await runMigrations(connectionFor("postgres"), testPasswords);
  } catch (error) {
    await stop();
    throw error;
  }
  return { connectionFor, exec, stop };
}

/** Runs one statement as one user, and returns its rows. */
export async function queryAs(
  connection: DbConnection,
  sql: string,
  values: unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const client = new Client(connection);
  await client.connect();
  try {
    const result = await client.query<Record<string, unknown>>(sql, values);
    return result.rows;
  } finally {
    await client.end();
  }
}
