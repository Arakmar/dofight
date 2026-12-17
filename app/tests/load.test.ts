import { expect, it } from "vitest";
import { loadSnapshot, loadSpells } from "../src/load";

const files: Record<string, unknown> = {
  "snapshot/dungeons.json": [{ id: 1, name: "Cour du Bouftou Royal", level: 30, monsterIds: [101], maps: [] }],
  "snapshot/monsters.json": [{ id: 101, name: "Bouftou" }],
  "snapshot/spells.json": [{ id: 202, name: "Morsure du Bouftou" }],
};
const withSummaries: Record<string, unknown> = {
  ...files,
  "summaries/index.json": { "1": { dungeonId: 1, dungeon: "Cour du Bouftou Royal", status: "draft", strategy: "x", monsters: {} } },
  "summaries/vocabulary.json": { tags: { flees: { category: "mechanic", label: "Fuyard", param: "none", icon: null } } },
};

it("loads summaries keyed by dungeon id and the vocabulary", async () => {
  const s = await loadSnapshot(async (p) => {
    if (!(p in withSummaries)) throw new Error("404");
    return withSummaries[p];
  });
  expect(s.summaries.get(1)?.dungeon).toBe("Cour du Bouftou Royal");
  expect(s.vocabulary.tags.flees.label).toBe("Fuyard");
});

it("loads the snapshot into maps", async () => {
  const s = await loadSnapshot(async (p) => {
    if (!(p in files)) throw new Error("404");
    return files[p];
  });
  expect(s.dungeons.get(1)?.name).toBe("Cour du Bouftou Royal");
  expect(s.monsters.get(101)?.name).toBe("Bouftou");
  expect(s.spells.get(202)?.name).toBe("Morsure du Bouftou");
  expect(s.summaries.size).toBe(0); // no summaries file: still loads
  expect(s.icons.size).toBe(0);
  expect(s.vocabulary.tags).toEqual({});
});

it("loads data/access.json when there, and does without it", async () => {
  const access = { areas: {}, dungeons: { "1": { area: "Astrub", level: 30, key: null, reqs: [] } } };
  const s = await loadSnapshot(async (p) => {
    const all: Record<string, unknown> = { ...files, "access.json": access };
    if (!(p in all)) throw new Error("404");
    return all[p];
  });
  expect(s.access).toEqual(access);
  const none = await loadSnapshot(async (p) => {
    if (!(p in files)) throw new Error("404");
    return files[p];
  });
  expect(none.access).toBeUndefined();
});

it("unpacks each monster's grades, Aventure grades and scaling (snapshot/grades.json)", async () => {
  const packed: Record<string, unknown> = {
    ...files,
    "snapshot/monsters.json": [{ id: 101, name: "Bouftou" }, { id: 8374, name: "Murhaine", adventure: { levelMin: 10 } }],
    "snapshot/grades.json": {
      "101": { g: [[30, 280, 480, 5, 4, 1, 2, 3, 4, 5]], s: [30, 280, 0, 5, 4, 1, 2, 3, 4, 5, 1.1, 1.5, 1.4, 1.3, 1.2, 1.1, 0.01] },
      "8374": { g: [[200, 6000, 900, 6, 3, 0, 0, 0, 0, 0]], a: [[10, 46, 109, 6, 2, -1, -5, -1, 14, 5]] },
    },
  };
  const s = await loadSnapshot(async (p) => {
    if (!(p in packed)) throw new Error("404");
    return packed[p];
  });
  const res = { n: 1, e: 2, f: 3, w: 4, a: 5 };
  expect(s.monsters.get(101)?.grades).toEqual([{ level: 30, hp: 280, init: 480, ap: 5, mp: 4, res }]);
  expect(s.monsters.get(101)?.scale).toEqual({
    level: 30, hp: 280, initBonus: 0, ap: 5, mp: 4, res,
    ratios: { hp: 1.1, str: 1.5, int: 1.4, cha: 1.3, agi: 1.2, wis: 1.1, power: 0.01 },
  });
  expect(s.monsters.get(8374)?.adventure?.grades?.[0]).toMatchObject({ level: 10, hp: 46, res: { n: -1, w: 14 } });
});

it("unpacks the spells of each grade when they differ (« p »)", async () => {
  const packed: Record<string, unknown> = {
    ...files,
    "snapshot/monsters.json": [{ id: 53, name: "Bwork Mage", spellIds: [10197, 10196] }],
    "snapshot/grades.json": { "53": { g: [[42, 300, 400, 6, 3, 0, 0, 0, 0, 0], [50, 380, 480, 6, 3, 0, 0, 0, 0, 0]], p: [[1010197, 10196], [10197, 10196]] } },
  };
  const s = await loadSnapshot(async (p) => {
    if (!(p in packed)) throw new Error("404");
    return packed[p];
  });
  expect(s.monsters.get(53)?.grades?.map((g) => g.spellIds)).toEqual([[1010197, 10196], [10197, 10196]]);
});

it("unpacks the combat characteristics of each grade and of the scaling, and the reference grade's spells", async () => {
  const combat = [180, 150, 0, 300, 20, 3, 10, 7, 0, 0, 5, 0, 0];
  const packed: Record<string, unknown> = {
    ...files,
    "snapshot/monsters.json": [{ id: 47, name: "Abraknyde", spellIds: [1] }],
    "snapshot/grades.json": { "47": {
      g: [[50, 690, 630, 7, 3, 0, 0, 0, 0, 0, ...combat]],
      s: [50, 690, 0, 7, 3, 0, 0, 0, 0, 0, 1.2, 1.4, 1.4, 1.4, 1.4, 2.8, 0.01, ...combat],
      r: [1000001],
    } },
  };
  const s = await loadSnapshot(async (p) => {
    if (!(p in packed)) throw new Error("404");
    return packed[p];
  });
  const expected = { str: 180, int: 150, cha: 0, agi: 300, power: 20, fixed: 3, heal: 10, crit: 7, flat: { n: 0, e: 0, f: 5, w: 0, a: 0 } };
  const m = s.monsters.get(47)!;
  expect(m.grades?.[0].combat).toEqual(expected);
  expect(m.scale?.combat).toEqual(expected);
  expect(m.scale?.spellIds).toEqual([1000001]);
});

it("unpacks the other characteristics that end a grade or the scaling (flat [id, value] pairs)", async () => {
  const combat = [180, 150, 0, 300, 20, 3, 10, 7, 0, 0, 5, 0, 0];
  const packed: Record<string, unknown> = {
    ...files,
    "snapshot/monsters.json": [{ id: 7222, name: "Monstre", spellIds: [1] }, { id: 8374, name: "Murhaine", adventure: { levelMin: 10 } }],
    "snapshot/grades.json": {
      "7222": {
        g: [[900, 41000, 13200, 25, 2, 15, 15, 15, 15, 15, ...combat, [12, 640, 26, 1, 27, 51, 28, 1000, 78, 100, 79, 70, 83, 36]],
          [910, 42000, 13200, 25, 2, 15, 15, 15, 15, 15, ...combat]],
        s: [900, 41000, 10000, 25, 2, 15, 15, 15, 15, 15, 1.2, 1.4, 1.4, 1.4, 1.4, 2.8, 0.01, ...combat, [55, -5, 79, 70]],
      },
      "8374": { g: [[200, 6000, 900, 6, 3, 0, 0, 0, 0, 0, ...combat]], a: [[10, 46, 109, 6, 2, -1, -5, -1, 14, 5, ...combat, [50, 8]]] },
    },
  };
  const s = await loadSnapshot(async (p) => {
    if (!(p in packed)) throw new Error("404");
    return packed[p];
  });
  const m = s.monsters.get(7222)!;
  expect(m.grades?.[0].more).toEqual({ 12: 640, 26: 1, 27: 51, 28: 1000, 78: 100, 79: 70, 83: 36 });
  expect(m.grades?.[0].combat?.crit).toBe(7);
  expect(m.grades?.[0].res).toEqual({ n: 15, e: 15, f: 15, w: 15, a: 15 });
  expect(m.grades?.[1].more).toBeUndefined(); // all zero: no tail
  expect(m.scale?.more).toEqual({ 55: -5, 79: 70 });
  expect(m.scale?.combat?.flat.f).toBe(5);
  expect(s.monsters.get(8374)?.adventure?.grades?.[0].more).toEqual({ 50: 8 });
});

it("loads the characteristics table when there, and does without it", async () => {
  const table = {
    hp: { id: 0, name: { fr: "Points de vie", en: "Health Points (HP)" }, icon: "characteristics/tx_lifePoints.webp" },
    groups: [{ id: 3, name: { fr: "Caractéristiques secondaires", en: "Secondary characteristics" },
      rows: [{ id: 79, name: { fr: "Tacle", en: "Lock" }, icon: "characteristics/tx_tackle.webp" }] }],
  };
  const all: Record<string, unknown> = { ...files, "snapshot/characteristics.json": table };
  const s = await loadSnapshot(async (p) => {
    if (!(p in all)) throw new Error("404");
    return all[p];
  });
  expect(s.characteristics).toEqual(table);
  const none = await loadSnapshot(async (p) => {
    if (!(p in files)) throw new Error("404");
    return files[p];
  });
  expect(none.characteristics).toBeUndefined();
});

it("leaves the spells out with `spells: false` (the web page's first list), then loads them on their own", async () => {
  const asked: string[] = [];
  const fetchJson = async (p: string) => {
    asked.push(p);
    if (!(p in files)) throw new Error("404");
    return files[p];
  };
  const s = await loadSnapshot(fetchJson, { spells: false });
  expect(asked).not.toContain("snapshot/spells.json");
  expect(s.spells.size).toBe(0);
  expect(s.monsters.get(101)?.name).toBe("Bouftou");
  expect((await loadSpells(fetchJson)).get(202)?.name).toBe("Morsure du Bouftou");
  // the installed app: with the rest
  asked.length = 0;
  await loadSnapshot(fetchJson);
  expect(asked).toContain("snapshot/spells.json");
});
