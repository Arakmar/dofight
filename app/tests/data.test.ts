import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DICTIONARIES, frenchSpaces, setLang, t, type Key } from "../src/i18n";
import { extraChunks, webpInfo } from "../e2e/webp";

const data = (path: string) => JSON.parse(readFileSync(resolve(__dirname, "../../data", path), "utf-8"));

describe("data the panel relies on", () => {
  it("every badge has an icon that exists (a missing file would leave the badge without one, silently)", () => {
    const vocab = data("summaries/vocabulary.json") as { tags: Record<string, { icon?: string | null }> };
    const icons = new Set(data("icons/index.json") as string[]);
    const missing = Object.entries(vocab.tags).filter(([, tag]) => !tag.icon || !icons.has(tag.icon)).map(([id]) => id);
    expect(missing).toEqual([]);
  });

  it("every icon the cards name is in the icon index (else the card shows the word: the initiative, 2026-12-12)", () => {
    const icons = new Set(data("icons/index.json") as string[]);
    const src = readFileSync(resolve(__dirname, "../src/render/monster.ts"), "utf-8");
    const named = [...src.matchAll(/"((?:hud|badges|characteristics)\/[\w-]+\.webp)"/g)].map((m) => m[1]);
    expect(named).toContain("characteristics/tx_initiative.webp");
    expect(named.filter((path) => !icons.has(path))).toEqual([]);
  });
});

describe("the stats sheet's data (F18)", () => {
  it("grades.json stays under its weight ceiling (3.4 MB: 2.44 MB before the other characteristics, 3.22 after)", () => {
    const bytes = readFileSync(resolve(__dirname, "../../data/snapshot/grades.json")).length;
    expect(bytes).toBeLessThan(3.4 * 1000 * 1000);
  });

  it("every icon characteristics.json names is in the icon index, a WebP with the image and nothing else", () => {
    type Row = { id: number; icon?: string };
    const table = data("snapshot/characteristics.json") as { hp: Row; groups: { id: number; rows: Row[] }[] };
    const rows = [table.hp, ...table.groups.flatMap((g) => g.rows)];
    expect(rows).toHaveLength(44); // HP and the 43 characteristics a grade has
    const icons = new Set(data("icons/index.json") as string[]);
    const named = [...new Set(rows.map((r) => r.icon))];
    expect(named.filter((path) => !path || !icons.has(path))).toEqual([]);
    for (const path of named) {
      const bytes = new Uint8Array(readFileSync(resolve(__dirname, "../../data/icons", path!)));
      expect(extraChunks(webpInfo(bytes)), path).toEqual([]);
    }
  });
});

describe("French typography", () => {
  const NNBSP = String.fromCharCode(0x202f);

  it("puts a narrow no-break space before « : ; ! ? % » and inside « »", () => {
    setLang("fr");
    expect(frenchSpaces("Zone : « A » 20 % !")).toBe(`Zone${NNBSP}: «${NNBSP}A${NNBSP}» 20${NNBSP}%${NNBSP}!`);
    setLang("en");
    expect(frenchSpaces("Zone : A")).toBe("Zone : A");
    setLang("fr");
  });

  it("turns straight apostrophes into ’ (French only)", () => {
    setLang("fr");
    expect(frenchSpaces("l'invocation d'Ougah")).toBe("l’invocation d’Ougah");
    setLang("en");
    expect(frenchSpaces("the boss's turn")).toBe("the boss's turn");
    setLang("fr");
  });

  it("no French text of the interface keeps a breakable space before those marks", () => {
    setLang("fr");
    const bad = (Object.keys(DICTIONARIES.fr) as Key[]).filter((key) => / [:;!?%»]|« /.test(t(key)));
    expect(bad).toEqual([]);
  });
});
