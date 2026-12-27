import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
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
 * What each service may do. Everything else is refused. Every run first closes
 * everything palimpsa_migrate owns, so removing a line takes the right away.
 */
const serviceRights = `
  GRANT SELECT, INSERT, UPDATE, DELETE ON setting TO palimpsa_app;
  GRANT SELECT ON setting TO palimpsa_collab, palimpsa_worker;
  GRANT SELECT ON backup_run TO palimpsa_worker;

  -- pg-boss's "Runtime roles" document explains these. Whoever can write to
  -- "bam" can run commands as palimpsa_migrate, so nobody else may.
  GRANT USAGE ON SCHEMA pgboss TO palimpsa_app, palimpsa_worker;
  GRANT SELECT ON ALL TABLES IN SCHEMA pgboss TO palimpsa_app, palimpsa_worker;
  GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss TO palimpsa_app, palimpsa_worker;
  -- The app only adds jobs. pg-boss also lists every running program.
  GRANT INSERT ON pgboss.job, pgboss.job_common TO palimpsa_app;
  GRANT INSERT, UPDATE, DELETE ON pgboss.instance TO palimpsa_app;
  -- The worker runs jobs and looks after the queues.
  GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO palimpsa_worker;
  REVOKE INSERT, UPDATE, DELETE ON pgboss.bam, pgboss.version FROM palimpsa_worker;
  GRANT UPDATE (cron_on, flow_on, reindex_on, monitor_backoff_on)
    ON pgboss.version TO palimpsa_worker;
`;

/** Creates the four users and lets them connect. Runs as the admin. */
export async function setUpUsers(admin: ClientBase): Promise<void> {
  await inTransaction(admin, async () => {
    for (const name of Object.values(userNames)) {
      const { rowCount } = await admin.query(
        "SELECT FROM pg_roles WHERE rolname = $1",
        [name],
      );
      if (rowCount === 0) await admin.query(`CREATE ROLE ${name}`);
      await admin.query(
        `ALTER ROLE ${name} LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB
         NOREPLICATION NOBYPASSRLS`,
      );
    }
    // By default everyone may connect to every database, and create temporary
    // tables there.
    await runEach(
      admin,
      `SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', datname)
         AS statement FROM pg_database`,
    );
    await runEach(
      admin,
      `SELECT format('GRANT CONNECT ON DATABASE %1$I TO ${services};
         GRANT CONNECT, CREATE ON DATABASE %1$I TO palimpsa_migrate',
         current_database()) AS statement`,
    );
    await admin.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
    await admin.query("GRANT CREATE ON SCHEMA public TO palimpsa_migrate");
    // Shows which WAL files still wait for a backup. Only an admin can grant it.
    await admin.query(
      "GRANT EXECUTE ON FUNCTION pg_ls_archive_statusdir() TO palimpsa_worker",
    );
  });
}

/** Sets the passwords of the users given. Runs as the admin. */
export async function setPasswords(
  admin: ClientBase,
  hashes: Partial<UserPasswords>,
): Promise<void> {
  await inTransaction(admin, async () => {
    for (const [service, hash] of Object.entries(hashes)) {
      const name = userNames[service as keyof UserPasswords];
      // `%L` lets PostgreSQL quote the value.
      await runEach(
        admin,
        `SELECT format('ALTER ROLE ${name} PASSWORD %L', $1::text) AS statement`,
        [hash],
      );
    }
  });
}

/**
 * Turns each password into the hash that PostgreSQL stores (SCRAM-SHA-256, RFC
 * 5803). PostgreSQL takes a hash as it is, so it never sees the password, and
 * can't write it to a log.
 */
export function hashPasswords(passwords: UserPasswords): UserPasswords {
  return {
    app: hashPassword(userNames.app, passwords.app),
    collab: hashPassword(userNames.collab, passwords.collab),
    worker: hashPassword(userNames.worker, passwords.worker),
    migrate: hashPassword(userNames.migrate, passwords.migrate),
  };
}

function hashPassword(user: string, password: string): string {
  // Other characters would have to be normalized first.
  if (!/^[ -~]+$/.test(password)) {
    throw new Error(
      `The password of ${user} must be plain letters, digits and symbols`,
    );
  }
  const iterations = 4096;
  const salt = randomBytes(16);
  const salted = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const sign = (text: string) =>
    createHmac("sha256", salted).update(text).digest();
  const storedKey = createHash("sha256").update(sign("Client Key")).digest();
  const serverKey = sign("Server Key");
  return (
    `SCRAM-SHA-256$${String(iterations)}:${salt.toString("base64")}` +
    `$${storedKey.toString("base64")}:${serverKey.toString("base64")}`
  );
}

/** Runs as palimpsa_migrate, which owns every table. */
export async function grantRights(migrate: ClientBase): Promise<void> {
  // In one transaction, so running services never lose a right they keep.
  await inTransaction(migrate, async () => {
    // Only what this user owns: it may not touch an extension's functions.
    // PostgreSQL lets everyone run a new function, so close those to PUBLIC.
    await runEach(
      migrate,
      `SELECT pg_catalog.format('REVOKE ALL ON %s FROM PUBLIC, ${services}', object)
         AS statement
       FROM (
         SELECT pg_catalog.format('SCHEMA %I', nspname), nspowner FROM pg_namespace
         UNION ALL
         SELECT pg_catalog.format('%s %s',
           CASE relkind WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END,
           oid::regclass), relowner
         FROM pg_class WHERE relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
         UNION ALL
         SELECT pg_catalog.format('ROUTINE %s', oid::regprocedure), proowner FROM pg_proc
       ) AS owned (object, owner)
       WHERE owner = current_user::regrole`,
    );
    await migrate.query(serviceRights);
  });
}

/** Runs each statement that a query puts together. */
async function runEach(
  client: ClientBase,
  query: string,
  values: string[] = [],
): Promise<void> {
  const { rows } = await client.query<{ statement: string }>(query, values);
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
