import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { englishView, type English } from "../src/english";
import { setLang } from "../src/i18n";
import { loadSnapshot } from "../src/load";
import { renderSongesSheet } from "../src/render/mechanic";
import { renderMonster, renderPeek } from "../src/render/monster";
import { renderRoom } from "../src/render/panel";
import { DEFAULTS, loadSettings } from "../src/settings";
import { importSettings } from "../src/settingsTransfer";
import type { Aberration, Display, RoomSummary } from "../src/types";
import { makeSnapshot, monster, plain, spell, VOCAB } from "./fixtures";

// F15 « En Songes » (owner, 2026-12-15): the game's « Aberration de … » text on the card of a boss the Songes change

afterEach(() => setLang("fr"));

const ALL: Display = {
  roomSummary: true, thumbnails: true, tagsDanger: true, tagsMechanic: true,
  resistances: true, spells: true, spellBadges: true, details: true,
};
const kabahal: Aberration = {
  id: 6654, pair: 861, title: "Aberration de Kabahal",
  text: "Kabahal abandonne son rituel démoniaque et n'est plus Invulnérable au début du combat.\nÀ partir du deuxième tour, il peut invoquer un Bras Démoniaque.",
};
const boss = monster({ id: 6654, name: "Kabahal", boss: true, spellIds: [1] });
const spells = new Map([[1, spell({ id: 1, name: "Menace grandissante" })]]);
const lunar = { title: "Cycle lunaire", gist: "Une phase par tour.", points: ["Pleine lune : renvoie."] };
const summary = { tags: [], detail: "Le garder loin.", mechanics: ["lunar-cycle"] };
const mechanics = new Map([["lunar-cycle", lunar]]);

function card(show: Display, a: Aberration | undefined = kabahal): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = renderMonster(boss, spells, summary, show, () => null, true, VOCAB, undefined, undefined, undefined, mechanics, undefined, undefined, false, true, a);
  return el;
}

describe("the « En Songes » block", () => {
  it("in Songes mode: the block, unfolded, between the summary and its chips and the spells; no chip", () => {
    const el = card({ ...ALL, songe: true });
    const block = el.querySelector(".songes-block");
    expect(block).not.toBeNull();
    expect(plain(block!.querySelector(".songes-head")?.textContent)).toBe("En Songes");
    expect(block!.querySelector(".songes-head svg.ic-songes")).not.toBeNull(); // the spiral of the « Songes » button
    expect(block!.querySelector(".songes-title")?.textContent).toBe("Aberration de Kabahal");
    // one paragraph per line of the game's text
    expect([...block!.querySelectorAll("p")].map((p) => plain(p.textContent))).toEqual([
      "Kabahal abandonne son rituel démoniaque et n'est plus Invulnérable au début du combat.",
      "À partir du deuxième tour, il peut invoquer un Bras Démoniaque.",
    ]);
    const order = [...el.querySelectorAll(".detail, .mechs, .songes-block, .spells")].map((x) => x.className.split(" ")[0]);
    expect(order).toEqual(["detail", "mechs", "songes-block", "spells"]);
    expect(el.querySelector(".mech.songes")).toBeNull();
  });

  it("outside Songes mode: one chip « Songes » in the mechanic chips' row, no block", () => {
    const el = card({ ...ALL, songe: false });
    expect(el.querySelector(".songes-block")).toBeNull();
    const chips = [...el.querySelectorAll(".mechs .mech")];
    expect(chips.map((c) => plain(c.textContent))).toEqual(["Cycle lunaire", "Songes"]);
    const chip = el.querySelector<HTMLElement>(".mech.songes")!;
    expect(chip.dataset.songes).toBe("6654");
    expect(chip.querySelector("svg.ic-songes")).not.toBeNull();
  });

  it("the chip makes a row of its own when the card has no mechanic sheet", () => {
    const el = document.createElement("div");
    el.innerHTML = renderMonster(boss, spells, { tags: [] }, ALL, () => null, true, VOCAB, undefined, undefined, undefined, undefined, undefined, undefined, false, true, kabahal);
    expect([...el.querySelectorAll(".mechs .mech")].map((c) => plain(c.textContent))).toEqual(["Songes"]);
  });

  it("always shown, no setting (owner, 2026-12-16): an old saved « songesBlock » is dropped; no Aberration, nothing", () => {
    const saved = loadSettings({ getItem: () => JSON.stringify({ songesBlock: false }) });
    expect("songesBlock" in saved).toBe(false);
    const imported = importSettings(JSON.stringify({ dofight: "settings", version: 1, settings: { songesBlock: false } }), DEFAULTS);
    expect(imported.ok && "songesBlock" in imported.settings).toBe(false);
    for (const songe of [true, false]) {
      expect(card({ ...ALL, songe, ...({ songesBlock: false } as object) }).querySelector(".songes-block, .mech.songes")).not.toBeNull();
      const none = card({ ...ALL, songe }, null as unknown as undefined);
      expect(none.querySelector(".songes-block, .mech.songes")).toBeNull();
    }
  });

  it("the hover preview of a folded boss shows the same: the block in Songes mode, the chip elsewhere", () => {
    const peek = (songe: boolean) => {
      const el = document.createElement("div");
      el.innerHTML = renderPeek(boss, spells, summary, { ...ALL, songe }, () => null, VOCAB, undefined, false, kabahal);
      return el;
    };
    expect(peek(true).querySelector(".songes-block")).not.toBeNull();
    expect(peek(false).querySelector(".mech.songes")).not.toBeNull();
  });

  it("the room's cards take it from the snapshot, by monster id", () => {
    const s = { ...makeSnapshot(), vocabulary: VOCAB, songes: new Map([[6654, kabahal]]) };
    const room: RoomSummary = { dungeonId: 165, dungeon: "x", status: "draft", strategy: "x", monsters: {} };
    const el = document.createElement("div");
    el.innerHTML = renderRoom(null, [boss, monster({ id: 9, name: "Bras" })], room, s, { ...ALL, songe: true }, () => null, "Songes", () => true, undefined, undefined, "", false, false, false, () => undefined, true);
    expect(el.querySelectorAll(".songes-block")).toHaveLength(1);
    expect(el.querySelector('.mob[data-monster="6654"] .songes-block')).not.toBeNull();
  });

  it("the chip's sheet: the Aberration as its title, first, as a mechanic sheet's (its bar takes it when pinned); no header", () => {
    const el = document.createElement("div");
    el.innerHTML = renderSongesSheet(kabahal);
    const sheet = el.querySelector(".mech-sheet.songes-sheet")!;
    expect(sheet).not.toBeNull();
    expect(sheet.querySelector(".songes-head")).toBeNull();
    expect(sheet.firstElementChild?.tagName).toBe("B");
    expect(sheet.firstElementChild?.textContent).toBe("Aberration de Kabahal");
    expect(sheet.querySelectorAll(":scope > p")).toHaveLength(2);
  });

  it("in English: « In the Dreams », the chip « Dreams »", () => {
    setLang("en");
    expect(plain(card({ ...ALL, songe: true }).querySelector(".songes-head")?.textContent)).toBe("In the Dreams");
    expect(plain(card({ ...ALL, songe: false }).querySelector(".mech.songes")?.textContent)).toBe("Dreams");
  });
});

describe("the Songes data", () => {
  const files: Record<string, unknown> = {
    "snapshot/dungeons.json": [],
    "snapshot/monsters.json": [{ id: 6654, name: "Kabahal" }],
    "snapshot/spells.json": [],
  };

  it("loads data/snapshot/songes.json by monster id, and does without it", async () => {
    const s = await loadSnapshot(async (p) => {
      const all: Record<string, unknown> = { ...files, "snapshot/songes.json": [kabahal] };
      if (!(p in all)) throw new Error("404");
      return all[p];
    });
    expect(s.songes?.get(6654)).toEqual(kabahal);
    const none = await loadSnapshot(async (p) => {
      if (!(p in files)) throw new Error("404");
      return files[p];
    });
    expect(none.songes?.size ?? 0).toBe(0);
  });

  it("the English view takes the English client's text, the French one when missing", () => {
    const fr = { ...makeSnapshot(), songes: new Map([[6654, kabahal], [7, { ...kabahal, id: 7 }]]) };
    const en = { monsters: new Map(), dungeons: new Map(), spells: new Map(), zoneEn: new Map(), zoneFr: new Map(),
      achievements: new Map(), bossAchievements: new Map(), translations: { text: {}, token: {} },
      songes: new Map([[6654, { ...kabahal, title: "Kabaal Aberration", text: "Kabaal forgoes his demonic ritual." }]]) } as English;
    const view = englishView(fr, en);
    expect(view.songes?.get(6654)?.title).toBe("Kabaal Aberration");
    expect(view.songes?.get(7)?.title).toBe("Aberration de Kabahal");
  });

  it("every Aberration in the data names a monster of the snapshot, in both languages", () => {
    const monsters = new Set((JSON.parse(readFileSync("../data/snapshot/monsters.json", "utf8")) as { id: number }[]).map((m) => m.id));
    for (const path of ["../data/snapshot/songes.json", "../data/snapshot/en/songes.json"]) {
      const rows = JSON.parse(readFileSync(path, "utf8")) as Aberration[];
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) expect(monsters.has(r.id), `${path} ${r.id}`).toBe(true);
    }
    // the game's « ennemis » and « alliés », said from the player's seat (reading grid, 2026-12-01)
    const fr = JSON.parse(readFileSync("../data/snapshot/songes.json", "utf8")) as Aberration[];
    for (const r of fr) expect(r.text, r.title).not.toMatch(/alli|ennemi/i);
    const en = JSON.parse(readFileSync("../data/snapshot/en/songes.json", "utf8")) as Aberration[];
    for (const r of en) expect(r.text, r.title).not.toMatch(/\ball(y|ies)\b|\benem/i);
    // the wanted posters' Aberration (owner, 2026-12-16), on each of the posters the game's spell names
    expect(fr.filter((r) => r.title === "Aberration des avis de recherche").length).toBeGreaterThan(60);
    expect(en.find((r) => r.pair === 898)?.title).toBe("Wanted Monster Aberration");
  });
});

it("the « Songes » button draws the spiral from icons.ts, not its own copy", () => {
  const html = readFileSync("index.html", "utf8");
  expect(html).not.toContain('<svg class="songe-icon"');
  expect(html).toMatch(/id="songe"[^>]*>\s*<span[^>]*data-icon="songes"/);
});
