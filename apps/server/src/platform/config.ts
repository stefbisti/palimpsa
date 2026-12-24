import { readFileSync } from "node:fs";
import { z } from "zod";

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

const variableNames = Object.keys(configSchema.in.shape);

/**
 * Reads and checks the environment. Any variable `X` can come from the file
 * named in `X_FILE`, which is how Docker hands over secrets. Errors name the
 * variable, never its value.
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const values = Object.fromEntries(
    variableNames.map((name) => [name, readVariable(env, name)]),
  );
  const result = configSchema.safeParse(values);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid configuration. ${problems.join("; ")}`);
  }
  return result.data;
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
