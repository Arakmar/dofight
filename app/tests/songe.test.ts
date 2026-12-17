import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { atRoomLevel, groupLevel, lineLevel, lineName, looksLikeName, matchName, nameIndex, readGroups, roomLevel, settleLevels, songeLevels, type HoveredGroup } from "../src/screen/songe";
import type { Monster } from "../src/types";
import fixture from "./fixtures/tooltip-lines.json";

// the real monster list: names as the game writes them
const monsters: Monster[] = JSON.parse(readFileSync(resolve(__dirname, "../../data/snapshot/monsters.json"), "utf-8"));
const index = nameIndex(monsters);
const names = (g: { monsters: { monster: Monster; count: number }[] }) => g.monsters.map((x) => `${x.monster.name}×${x.count}`);

describe("songe: group tooltips", () => {
  it("reads the header despite misread letters", () => {
    expect(groupLevel("Niveau 132")).toBe(132);
    expect(groupLevel("Niueau 468")).toBe(468);
    expect(groupLevel("Level 200")).toBe(200);
    expect(groupLevel("Volkorne ébène sauvage (68)")).toBeUndefined();
  });

  it("drops the level whatever bracket the OCR read", () => {
    expect(lineName("Volkorne pourpre sauvage (68}")).toBe("Volkorne pourpre sauvage");
    expect(lineName("Volkorne orchidée sauvage {70)")).toBe("Volkorne orchidée sauvage");
    expect(lineName("Volkorne ébène sauvage")).toBe("Volkorne ébène sauvage");
    // the level read without its brackets, on a dark map (owner's log, 2026-11-21)
    expect(lineName("Volkorne indigo sauvage (bbi")).toBe("Volkorne indigo sauvage");
    expect(lineName("Volkorne orchidee souvage 4641")).toBe("Volkorne orchidee souvage");
    expect(lineName("Volkorne pourpre souvoge 6621")).toBe("Volkorne pourpre souvoge");
    // a name whose own last word is short keeps it: no digit and no bracket in it
    expect(lineName("Tofu malade")).toBe("Tofu malade");
  });

  it("matches cut and misread names", () => {
    expect(matchName("Volkorne indigo sauvag", index)?.name).toBe("Volkorne indigo sauvage");
    expect(matchName("olkorne pourpre sauvage", index)?.name).toBe("Volkorne pourpre sauvage");
    expect(matchName("Volkorne ébène sauvagi", index)?.name).toBe("Volkorne ébène sauvage");
    expect(matchName("103 466", index)).toBeNull();
  });

  it("matches a name read with lookalike letters and digits (Apple Vision on small text)", () => {
    // Cyrillic К, і and п in a Latin word: the glyphs are the same
    expect(matchName("Кurookіп", index)?.name).toBe("Kurookin");
    // « Ino-Naru » with three letters read as digits, and a Cyrillic о and г on top (owner's log, 2026-11-21)
    expect(matchName("Іn9-Nог4", index)?.name).toBe("Ino-Naru");
    expect(matchName("1n0-Nor4", index)?.name).toBe("Ino-Naru");
    // the experience lines of a tooltip stand for no monster and must stay unmatched
    expect(matchName("155 538 7P", index)).toBeNull();
    expect(matchName("38 881 1P", index)).toBeNull();
    expect(matchName("262 550 HP Groupe", index)).toBeNull();
  });

  it("refuses the words of a tooltip that are no monster", () => {
    // « Groupe » is one letter from « Groute », a real monster
    expect(matchName("Groupe", index)).toBeNull();
    // but « Groute » is a monster as well as one letter from « Groupe »: an exact name is never a stopword
    expect(matchName("Groute", index)?.name).toBe("Groute");
    expect(matchName("Niveau", index)).toBeNull();
    expect(matchName("Level", index)).toBeNull();
  });

  it("asks more of a short name than of a long one", () => {
    // one wrong letter on a four-letter name is still a match
    expect(matchName("7ofu", index)?.name).toBe("Tofu");
    // two are not: « P1ou » was read as « Fou » and « Lvl » as « Lie »
    expect(matchName("P1ou", index)).toBeNull();
    expect(matchName("Lvl", index)).toBeNull();
  });

  it("looks in the zone's own monsters first, then in the whole game", () => {
    // « Craqueleur » and « Croqueleur » are both real and one letter apart: a name read short sits between them
    const zone = nameIndex(monsters.filter((m) => m.name === "Craqueleur"));
    expect(matchName("Crqueleur", zone, index)?.name).toBe("Craqueleur");
    // and a name read whole, one letter from the zone's own, is that one misread: « a » for « o » is what the OCR
    // does, and a zone holding the one and not the other is what tells them apart
    expect(matchName("Croqueleur", zone, index)?.name).toBe("Craqueleur");
    // the whole game still answers for a monster the zone has nothing like
    expect(matchName("Croqueleur", nameIndex(monsters.filter((m) => m.name === "Tofu")), index)?.name).toBe("Croqueleur");
  });

  it("reads a group whose levels lost their brackets (owner's dark map, 2026-11-21)", () => {
    const lines = [
      { x: 742, y: 460, w: 223, h: 20, text: "Niveau 192" },
      { x: 742, y: 482, w: 223, h: 20, text: "155 538 7P" },
      { x: 742, y: 504, w: 223, h: 20, text: "38 881 1P Groupe" },
      { x: 742, y: 526, w: 223, h: 20, text: "Volkorne indigo sauvage (bbi" },
      { x: 742, y: 548, w: 223, h: 20, text: "Volkorne orchidee souvage 4641" },
      { x: 742, y: 570, w: 223, h: 20, text: "Volkorne pourpre souvoge 6621" },
    ];
    const groups = readGroups(lines, index);
    expect(groups).toHaveLength(1);
    expect(groups[0].level).toBe(192);
    expect(names(groups[0])).toEqual([
      "Volkorne indigo sauvage×1",
      "Volkorne orchidée sauvage×1",
      "Volkorne pourpre sauvage×1",
    ]);
  });

  it("reads three groups side by side, each with its own monsters (real frame)", () => {
    const groups = readGroups(fixture.three_groups, index);
    expect(groups.map((g) => g.level)).toEqual([468, 200, 132]);
    expect(names(groups[1])).toEqual(["Volkorne ébène sauvage×2", "Volkorne pourpre sauvage×1"]);
    expect(names(groups[2])).toEqual(["Volkorne indigo sauvage×1", "Volkorne ébène sauvage×1"]);
    expect(groups[0].monsters.reduce((n, x) => n + x.count, 0)).toBe(7);
  });

  it("reads a group of eight (real frame)", () => {
    const groups = readGroups(fixture.two_groups, index);
    const big = groups.find((g) => g.level === 526)!;
    expect(big.monsters.reduce((n, x) => n + x.count, 0)).toBe(8);
    expect(names(big)).toEqual(["Volkorne orchidée sauvage×2", "Volkorne indigo sauvage×4", "Volkorne pourpre sauvage×2"]);
  });
});

describe("songe: each monster's own level", () => {
  const byName = (name: string) => monsters.find((m) => m.name === name)!;
  const tofoune = byName("Tofoune");
  const tofu = byName("Tofu");
  const levelsOf = (g: HoveredGroup) => g.monsters.map((x) => `${x.monster.name} ${x.levels.join(",")}`);

  it("takes a level only from digits between brackets, whatever bracket the OCR read", () => {
    expect(["Tofu (66)", "Tofu (68}", "Tofu {70)", "Tofu 4641", "Tofu (bbi", "Tofu", "Tofu (6b)"].map(lineLevel))
      .toEqual([66, 68, 70, null, null, null, null]);
  });

  it("deduces the one level missing from the group's level", () => {
    const g = settleLevels({ level: 132, monsters: [{ monster: tofoune, count: 1, levels: [66] }, { monster: tofu, count: 1, levels: [null] }] });
    expect(g.monsters.map((x) => x.levels)).toEqual([[66], [66]]);
  });

  it("drops the levels when they do not add up to the group's", () => {
    const g = settleLevels({ level: 132, monsters: [{ monster: tofoune, count: 1, levels: [66] }, { monster: tofu, count: 1, levels: [4641] }] });
    expect(g.monsters.flatMap((x) => x.levels)).toEqual([null, null]);
  });

  it("keeps what it read when the group's level is unknown, and deduces nothing from two missing", () => {
    const unknown = settleLevels({ level: null, monsters: [{ monster: tofoune, count: 1, levels: [66] }, { monster: tofu, count: 1, levels: [null] }] });
    expect(unknown.monsters.map((x) => x.levels)).toEqual([[66], [null]]);
    const two = settleLevels({ level: 200, monsters: [{ monster: tofoune, count: 2, levels: [null, null] }, { monster: tofu, count: 1, levels: [66] }] });
    expect(two.monsters.map((x) => x.levels)).toEqual([[null, null], [66]]);
  });

  it("keeps a monster's highest level across groups", () => {
    const groups: HoveredGroup[] = [
      { level: 62, monsters: [{ monster: tofu, count: 1, levels: [62] }] },
      { level: 136, monsters: [{ monster: tofu, count: 1, levels: [70] }, { monster: tofoune, count: 1, levels: [66] }] },
      { level: null, monsters: [{ monster: tofoune, count: 1, levels: [null] }] },
    ];
    const levels = songeLevels(groups);
    expect(levels.get(tofu.id)).toBe(70);
    expect(levels.get(tofoune.id)).toBe(66);
  });

  it("reads every level of a group of eight, which add up to its own (real frame)", () => {
    const big = readGroups(fixture.two_groups, index).find((g) => g.level === 526)!;
    expect(big.monsters.flatMap((x) => x.levels).reduce((n: number, l) => n + (l ?? 0), 0)).toBe(526);
  });

  it("deduces the level the OCR lost, from the group's (real frame)", () => {
    const g = readGroups(fixture.three_groups, index).find((x) => x.level === 132)!;
    expect(levelsOf(g)).toEqual(["Volkorne indigo sauvage 66", "Volkorne ébène sauvage 66"]);
  });
});

describe("songe: a name not recognised (review, 2026-12-12)", () => {
  const line = (text: string, y: number) => ({ text, x: 100, y, w: 160, h: 11 });

  it("deduces no level when a monster of the group was not recognised", () => {
    // « Niveau 200 »: a Tofoune (60), a name the reading got wrong (70), a Tofu whose level was not read: the Tofu
    // is not 140
    const lines = [line("Niveau 200", 0), line("Tofoune (60)", 30), line("Qwrtzplkj vrbn (70)", 55), line("Tofu", 80)];
    const g = readGroups(lines, index)[0];
    expect(g.monsters.map((x) => `${x.monster.name} ${x.levels.join(",")}`)).toEqual(["Tofoune 60", "Tofu "]);
  });

  it("tells a monster's line from the experience lines", () => {
    expect(["Qwrtzplkj vrbn (70)", "Volkorne ébène sauvagi", "266 701 HP", "103 466", "155 538 XP"].map(looksLikeName))
      .toEqual([true, true, false, false, false]);
  });
});

describe("songe: the room's level from the group's", () => {
  // the owner's Songe of level 200 (2026-12-17): the bestiary shows the Chafer Rōnin (reference 40) and the Tofu Royal
  // (120) at 200, the Terristocrate, Poulpée and Frimar (212) at their reference grade, and the group reads 1036
  const byId = (id: number) => monsters.find((m) => m.id === id)!;
  const refs = new Map([[3238, 40], [3747, 212], [4440, 212], [3390, 212], [382, 120]]);
  const reference = (m: Monster) => refs.get(m.id) ?? null;
  const one = (id: number, count = 1): HoveredGroup["monsters"][number] => ({ monster: byId(id), count, levels: Array(count).fill(null) });
  const levelsOf = (g: HoveredGroup) => g.monsters.flatMap((x) => x.levels);

  it("finds the room's level of the owner's group: each monster at it or at its higher reference", () => {
    expect(roomLevel(1036, [40, 212, 212, 212, 120])).toEqual({ level: 200, sure: true });
    // the Tofu Royal first, as on the tooltip; its line said nothing sure
    const group: HoveredGroup = { level: 1036, monsters: [one(382), one(3238), one(3390), one(3747), one(4440)] };
    const room = atRoomLevel(group, reference)!;
    expect(room.level).toBe(200);
    expect(room.sure).toBe(true);
    expect(levelsOf(room.group)).toEqual([200, 200, 212, 212, 212]);
    expect(songeLevels([room.group]).get(382)).toBe(200);
  });

  it("overrides the levels the lines read: the group's level decides", () => {
    // the lines read as the references (40, 212, 120): they do not add up, the room's level does
    const group: HoveredGroup = { level: 1036, monsters: [{ monster: byId(382), count: 1, levels: [120] }, { monster: byId(3238), count: 1, levels: [40] }, one(3390), one(3747), one(4440)] };
    expect(levelsOf(atRoomLevel(group, reference)!.group)).toEqual([200, 200, 212, 212, 212]);
  });

  it("shares the group's level out evenly when every reference is below it", () => {
    expect(roomLevel(400, [40, 120])).toEqual({ level: 200, sure: true });
    const group: HoveredGroup = { level: 600, monsters: [one(3238, 2), one(382)] };
    const room = atRoomLevel(group, reference)!;
    expect(room).toMatchObject({ level: 200, sure: true });
    expect(levelsOf(room.group)).toEqual([200, 200, 200]);
    // no level fits exactly: the highest under it, not sure
    expect(roomLevel(401, [40, 120])).toEqual({ level: 200, sure: false });
  });

  it("handles one monster, and a group's level under the references' sum", () => {
    expect(roomLevel(300, [212])).toEqual({ level: 300, sure: true });
    expect(roomLevel(212, [212])).toEqual({ level: 212, sure: true });
    // 500 fits no room for three monsters of reference 212 at the least: each at its reference
    const group: HoveredGroup = { level: 500, monsters: [one(3390), one(3747), one(4440)] };
    const room = atRoomLevel(group, reference)!;
    expect(room.sure).toBe(false);
    expect(levelsOf(room.group)).toEqual([212, 212, 212]);
  });

  it("takes a monster with no reference to be at the room's level, and says it is not sure", () => {
    expect(roomLevel(612, [212, null])).toEqual({ level: 306, sure: false });
    const group: HoveredGroup = { level: 612, monsters: [one(3390), one(31)] };
    expect(levelsOf(atRoomLevel(group, reference)!.group)).toEqual([306, 306]);
  });

  it("finds nothing without the group's level or with a monster not recognised", () => {
    expect(atRoomLevel({ level: null, monsters: [one(382)] }, reference)).toBeNull();
    expect(atRoomLevel({ level: 400, monsters: [one(382)], unrecognised: 1 }, reference)).toBeNull();
  });
});
