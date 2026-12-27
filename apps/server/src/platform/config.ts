import { readFileSync } from "node:fs";
import { z } from "zod";

/** Values with commas between them. */
const list = z.string().transform((text) =>
  text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== ""),
);

const configSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    /** The main host, with a port if the address has one. */
    PALIMPSA_DOMAIN: z
      .string()
      .regex(
        /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/,
        "must be a lowercase host such as palimpsa.app",
      )
      .optional(),
    APP_VERSION: z.string().default("dev"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),
    // Only the entry points that use the database need these. They call
    // `databaseConnection`, which refuses to start without them.
    DATABASE_HOST: z.string().optional(),
    DATABASE_PORT: z.coerce.number().int().min(1).max(65_535).default(5432),
    DATABASE_NAME: z.string().default("palimpsa"),
    DATABASE_USER: z.string().optional(),
    DATABASE_PASSWORD: z.string().optional(),
    // Only the worker uses these. It calls `emailSettings`, which refuses to
    // start when one it needs is missing.
    EMAIL_MODE: z.enum(["log", "brevo"]).optional(),
    // `fetch` shows a key it can't put in a header in its error, so check first.
    BREVO_API_KEY: z
      .string()
      .regex(/^[\w-]+$/, "must be letters, digits, - and _ on one line")
      .optional(),
    ALERT_EMAILS: list.pipe(z.array(z.email())).default([]),
    BACKUPS_EXPECTED: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .default(true),
    DISK_PATHS: list.default(["/"]),
  })
  .refine(
    (config) =>
      config.NODE_ENV !== "production" || config.PALIMPSA_DOMAIN !== undefined,
    {
      path: ["PALIMPSA_DOMAIN"],
      error: "is required in production",
      // Also check when other variables are wrong, to report all at once.
      when: () => true,
    },
  )
  .transform((config) => ({
    ...config,
    PALIMPSA_DOMAIN: config.PALIMPSA_DOMAIN ?? "palimpsa.localhost:8443",
  }));

export type Config = z.output<typeof configSchema>;

/** Only `migrate.ts` gets these. No running service ever does. */
const migrationPasswordsSchema = z
  .object({
    DATABASE_ADMIN_PASSWORD: z.string(),
    DB_APP_PASSWORD: z.string(),
    DB_COLLAB_PASSWORD: z.string(),
    DB_WORKER_PASSWORD: z.string(),
    DB_MIGRATE_PASSWORD: z.string(),
  })
  .transform((passwords) => ({
    admin: passwords.DATABASE_ADMIN_PASSWORD,
    users: {
      app: passwords.DB_APP_PASSWORD,
      collab: passwords.DB_COLLAB_PASSWORD,
      worker: passwords.DB_WORKER_PASSWORD,
      migrate: passwords.DB_MIGRATE_PASSWORD,
    },
  }));

/**
 * Reads and checks the environment. Any variable `X` can come from the file
 * named in `X_FILE`, which is how Docker hands over secrets. Errors name the
 * variable, never its value.
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  return check(configSchema, readVariables(env, configSchema.in.shape));
}

/** Like `loadConfig`, for the passwords of the admin and the four users. */
export function loadMigrationPasswords(env: NodeJS.ProcessEnv) {
  const schema = migrationPasswordsSchema;
  return check(schema, readVariables(env, schema.in.shape));
}

function check<T>(schema: z.ZodType<T>, values: unknown): T {
  const result = schema.safeParse(values);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid configuration. ${problems.join("; ")}`);
  }
  return result.data;
}

function readVariables(env: NodeJS.ProcessEnv, shape: object) {
  return Object.fromEntries(
    Object.keys(shape).map((name) => [name, readVariable(env, name)]),
  );
}

/** An empty variable counts as missing: Compose passes unset ones that way. */
function readVariable(
  env: NodeJS.ProcessEnv,
  name: string,
): string | undefined {
  const value = env[name] || undefined;
  const file = env[`${name}_FILE`] || undefined;
  if (file === undefined) return value;
  if (value !== undefined) {
    throw new Error(`${name} and ${name}_FILE are both set. Use one.`);
  }
  try {
    return readFileSync(file, "utf8").replace(/\r?\n$/, "") || undefined;
  } catch (cause) {
    throw new Error(`Can't read the file named in ${name}_FILE`, { cause });
  }
}
