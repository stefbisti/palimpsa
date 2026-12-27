// @vitest-environment node
import { fileURLToPath } from "node:url";
import { build, type Rolldown } from "vite";
import { beforeAll, describe, expect, it } from "vitest";

/** What the security policy (spec §9.3) allows in the built page. */
describe("the built app", () => {
  let files: Map<string, string>;
  let page: string;

  beforeAll(async () => {
    const result = (await build({
      root: fileURLToPath(new URL("..", import.meta.url)),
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
    const styles = [...files].filter(([name]) => name.endsWith(".css"));
    expect(styles).not.toHaveLength(0);
    for (const [, css] of styles) expect(css).not.toMatch(/url\(|@import/);
  });
});
