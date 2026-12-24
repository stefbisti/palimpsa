import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { loadConfig, loadMigrationPasswords } from "../src/platform/config.js";

const folder = mkdtempSync(join(tmpdir(), "palimpsa-config-"));
afterAll(() => {
  rmSync(folder, { recursive: true });
});

function secretFile(content: string): string {
  const path = join(folder, "secret");
  writeFileSync(path, content);
  return path;
}

test("fills in defaults outside production", () => {
  expect(loadConfig({})).toEqual({
    NODE_ENV: "development",
    PALIMPSA_DOMAIN: "palimpsa.localhost:8443",
    APP_VERSION: "dev",
    PORT: 3000,
    LOG_LEVEL: "info",
    DATABASE_PORT: 5432,
    DATABASE_NAME: "palimpsa",
  });
});

test.each(["\n", "\r\n"])(
  "reads a value from X_FILE and trims the newline (%j)",
  (newline) => {
    const config = loadConfig({
      PALIMPSA_DOMAIN_FILE: secretFile(`notes.example${newline}`),
    });
    expect(config.PALIMPSA_DOMAIN).toBe("notes.example");
  },
);

test("throws when X and X_FILE are both set", () => {
  const env = {
    PALIMPSA_DOMAIN: "a.example",
    PALIMPSA_DOMAIN_FILE: secretFile("b.example"),
  };
  expect(() => loadConfig(env)).toThrow(
    "PALIMPSA_DOMAIN and PALIMPSA_DOMAIN_FILE are both set",
  );
});

test("names the variable when its file can't be read", () => {
  const env = { PALIMPSA_DOMAIN_FILE: join(folder, "missing") };
  expect(() => loadConfig(env)).toThrow("PALIMPSA_DOMAIN_FILE");
});

test.each([undefined, ""])(
  "production refuses to start without PALIMPSA_DOMAIN (%j)",
  (value) => {
    const env = { NODE_ENV: "production", PALIMPSA_DOMAIN: value };
    expect(() => loadConfig(env)).toThrow("PALIMPSA_DOMAIN");
  },
);

test("names the missing variable in the error, never a value", () => {
  let message = "";
  try {
    loadConfig({
      NODE_ENV: "production",
      PORT: "SECRET123",
      LOG_LEVEL: "SECRET123",
    });
  } catch (error) {
    message = String(error);
  }
  expect(message).toContain("PALIMPSA_DOMAIN");
  expect(message).toContain("PORT");
  expect(message).toContain("LOG_LEVEL");
  expect(message).not.toContain("SECRET123");
});

test.each(["https://palimpsa.app", "palimpsa.app/", "Palimpsa.app", "*.app"])(
  "refuses %s as a domain",
  (value) => {
    expect(() => loadConfig({ PALIMPSA_DOMAIN: value })).toThrow(
      "PALIMPSA_DOMAIN",
    );
  },
);

test("migrations need every password, each from a value or a file", () => {
  const env = {
    DATABASE_ADMIN_PASSWORD: "a",
    DB_APP_PASSWORD_FILE: secretFile("b\n"),
    DB_COLLAB_PASSWORD: "c",
    DB_WORKER_PASSWORD: "d",
    DB_MIGRATE_PASSWORD: "e",
  };
  expect(loadMigrationPasswords(env)).toEqual({
    admin: "a",
    users: { app: "b", collab: "c", worker: "d", migrate: "e" },
  });
  expect(() =>
    loadMigrationPasswords({ ...env, DB_WORKER_PASSWORD: "" }),
  ).toThrow("DB_WORKER_PASSWORD");
});
