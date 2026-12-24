import type { ClientBase } from "pg";

/** One database user per service, and one that owns the tables. */
export const userNames = {
  app: "palimpsa_app",
  collab: "palimpsa_collab",
  worker: "palimpsa_worker",
  migrate: "palimpsa_migrate",
} as const;

export type UserPasswords = Record<keyof typeof userNames, string>;

const services = [userNames.app, userNames.collab, userNames.worker].join(", ");

/**
 * What each service may do. Everything else is refused. Every run first takes
 * back all rights on tables, sequences and functions in `public` and `pgboss`,
 * so removing a line takes the right away. For another schema, add it there.
 */
const serviceRights = `
  GRANT SELECT, INSERT, UPDATE, DELETE ON setting TO palimpsa_app;
  GRANT SELECT ON setting TO palimpsa_collab, palimpsa_worker;
  GRANT SELECT ON backup_run TO palimpsa_worker;

  -- pg-boss's "Runtime roles" document explains these. Whoever can write to
  -- "bam" can run commands as palimpsa_migrate, so nobody else may.
  GRANT USAGE ON SCHEMA pgboss TO palimpsa_app, palimpsa_worker;
  GRANT SELECT ON ALL TABLES IN SCHEMA pgboss TO palimpsa_app, palimpsa_worker;
  -- The app only adds jobs. pg-boss also lists every running program.
  GRANT INSERT ON pgboss.job, pgboss.job_common TO palimpsa_app;
  GRANT INSERT, UPDATE, DELETE ON pgboss.instance TO palimpsa_app;
  -- The worker runs jobs and looks after the queues.
  GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO palimpsa_worker;
  REVOKE INSERT, UPDATE, DELETE ON pgboss.bam, pgboss.version FROM palimpsa_worker;
  GRANT UPDATE (cron_on, flow_on, reindex_on, monitor_backoff_on)
    ON pgboss.version TO palimpsa_worker;
`;

/** Creates the four users or brings them up to date. Runs as the admin. */
export async function setUpUsers(
  admin: ClientBase,
  passwords: UserPasswords,
): Promise<void> {
  // PostgreSQL can log statements, and the ones below hold passwords.
  await admin.query(`
    SET log_statement = 'none';
    SET log_min_error_statement = 'panic';
    SET log_min_duration_statement = -1;
    SET log_min_duration_sample = -1;
    SET log_transaction_sample_rate = 0;
  `);
  await inTransaction(admin, async () => {
    for (const [service, name] of Object.entries(userNames)) {
      const password = passwords[service as keyof UserPasswords];
      const { rowCount } = await admin.query(
        "SELECT FROM pg_roles WHERE rolname = $1",
        [name],
      );
      if (rowCount === 0) await admin.query(`CREATE ROLE ${name}`);
      await runFormatted(
        admin,
        `ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION
         NOBYPASSRLS PASSWORD %L`,
        [name, password],
      );
    }
  });
  await admin.query("RESET ALL");
  await inTransaction(admin, async () => {
    const { rows } = await admin.query<{ name: string }>(
      "SELECT current_database() AS name",
    );
    const database = rows.map((row) => row.name);
    // By default everyone may connect and create temporary tables.
    await runFormatted(
      admin,
      "REVOKE ALL ON DATABASE %I FROM PUBLIC",
      database,
    );
    await runFormatted(
      admin,
      `GRANT CONNECT ON DATABASE %I TO ${services}, palimpsa_migrate`,
      database,
    );
    await runFormatted(
      admin,
      "GRANT CREATE ON DATABASE %I TO palimpsa_migrate",
      database,
    );
    await admin.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
    await admin.query("GRANT CREATE ON SCHEMA public TO palimpsa_migrate");
  });
}

/** Runs as palimpsa_migrate, which owns every table. */
export async function grantRights(migrate: ClientBase): Promise<void> {
  // In one transaction, so running services never lose a right they keep.
  await inTransaction(migrate, async () => {
    await migrate.query(
      `REVOKE ALL ON ALL TABLES IN SCHEMA public, pgboss FROM ${services};
       REVOKE ALL ON ALL SEQUENCES IN SCHEMA public, pgboss FROM ${services};
       REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public, pgboss FROM ${services};
       REVOKE ALL ON SCHEMA pgboss FROM ${services};`,
    );
    await migrate.query(serviceRights);
  });
}

/** Lets PostgreSQL quote the values: `%I` is a name and `%L` is text. */
async function runFormatted(
  client: ClientBase,
  template: string,
  values: string[],
): Promise<void> {
  const { rows } = await client.query<{ statement: string }>(
    "SELECT format($1, VARIADIC $2::text[]) AS statement",
    [template, values],
  );
  for (const { statement } of rows) await client.query(statement);
}

async function inTransaction(
  client: ClientBase,
  run: () => Promise<void>,
): Promise<void> {
  await client.query("BEGIN");
  try {
    await run();
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
