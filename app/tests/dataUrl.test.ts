import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dataUrl } from "../src/dataUrl";

/** Every .ts file under src/. */
function sources(dir = "src"): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith(".ts") ? [path] : [];
  });
}

describe("where the app finds a data file (dataUrl.ts)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is the same absolute path as ever in the installed app", () => {
    expect(dataUrl("icons/hud/achievements.png")).toBe("/icons/hud/achievements.png");
    expect(dataUrl("/snapshot/monsters.json")).toBe("/snapshot/monsters.json");
  });

  it("is under the site's folder in the web page", () => {
    vi.stubEnv("BASE_URL", "/app/");
    expect(dataUrl("icons/hud/achievements.png")).toBe("/app/icons/hud/achievements.png");
    expect(dataUrl("guide/corner-fr.png")).toBe("/app/guide/corner-fr.png");
  });

  // a path written whole works in the installed app and misses under /app/ on the site, without a word
  it("is the only way src/ reaches data/: no literal /icons/, /guide/ or fetch of an absolute path", () => {
    const literal = /["'`]\/(?:icons|guide|snapshot|summaries)\/|fetch\(\s*`\//;
    const found = sources()
      .filter((path) => !path.endsWith("dataUrl.ts"))
      .flatMap((path) => readFileSync(path, "utf8").split("\n").map((line, i) => [path, i + 1, line] as const))
      .filter(([, , line]) => literal.test(line))
      .map(([path, n]) => `${path}:${n}`);
    expect(found).toEqual([]);
  });

  it("asks the installed app's own files without a version", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => (asked.push(url), { ok: true, json: async () => ({}) }));
    const { fetchFromApp } = await import("../src/load");
    await fetchFromApp("snapshot/monsters.json");
    expect(asked).toEqual(["/snapshot/monsters.json"]);
    vi.unstubAllGlobals();
  });
});
