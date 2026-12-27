// @vitest-environment node
import { fileURLToPath } from "node:url";
import { build, resolveConfig, type Rolldown } from "vite";
import { beforeAll, describe, expect, it } from "vitest";

/** What the security policy (spec §9.3) allows in the built page. */
describe("the built app", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  let files: Map<string, string>;
  let page: string;

  beforeAll(async () => {
    const result = (await build({
      root,
      mode: "production",
      logLevel: "error",
      build: { write: false },
    })) as Rolldown.RolldownOutput;
    files = new Map(
      result.output.map((file) => [
        file.fileName,
        file.type === "chunk" ? file.code : String(file.source),
      ]),
    );
    page = files.get("index.html") ?? "";
  }, 60_000);

  it("has no inline scripts, styles or event handlers", () => {
    const scripts = page.match(/<script[^>]*>/g) ?? [];
    expect(scripts).not.toHaveLength(0);
    for (const script of scripts) expect(script).toMatch(/\ssrc="\//);
    expect(page).not.toMatch(/<style|\sstyle=|\son\w+=/);
  });

  it("loads nothing from other sites or from data addresses", () => {
    expect(page).not.toMatch(/(src|href)="(?!\/[^/])/);
    // Our own files, such as fonts, are fine: `url(/assets/…)`.
    expect(styles()).not.toMatch(/url\(["']?(?!\/[^/])|@import/);
  });

  it("never turns a small file into a data address", async () => {
    const config = await resolveConfig({ root, logLevel: "error" }, "build");
    expect(config.build.assetsInlineLimit).toBe(0);
  });

  it("lets the dev server reach the API", async () => {
    const config = await resolveConfig({ root, logLevel: "error" }, "serve");
    expect(config.server.proxy).toHaveProperty(["^/api/", "target"]);
  });

  it("keeps keyboard focus visible in high-contrast mode", () => {
    // Forced colours remove shadows, so a ring needs a real outline as well.
    expect(styles()).not.toMatch(/outline-(none|0)\b/);
  });

  function styles() {
    const css = [...files].filter(([name]) => name.endsWith(".css"));
    expect(css).not.toHaveLength(0);
    return css.map(([, code]) => code).join("\n");
  }
});
