import { Writable } from "node:stream";
import { loadConfig } from "../../src/platform/config.js";
import { createLogger } from "../../src/platform/logger.js";

export const domain = "palimpsa.test";
export const origin = `https://${domain}`;

export const testConfig = loadConfig({
  NODE_ENV: "test",
  PALIMPSA_DOMAIN: domain,
  APP_VERSION: "test",
  LOG_LEVEL: "trace",
});

/** A real logger that writes to memory, so tests can read what was logged. */
export function captureLogs() {
  const lines: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(chunk.toString());
      done();
    },
  });
  return {
    logger: createLogger(testConfig, destination),
    text: () => lines.join(""),
  };
}
