import { describe, expect, it } from "vitest";
import { cardStats, clampSonge, SONGE_MAX, SONGE_MIN, sigFig2, songeStats } from "../src/levels";
import type { Grade, Scale } from "../src/types";

// the Bouftou (101): reference grade level 30, 280 HP, 5 AP, 4 MP, no initiative bonus
const bouftou: Scale = {
  level: 30, hp: 280, initBonus: 0, ap: 5, mp: 4, res: { n: 5, e: 0, f: 0, w: 0, a: 0 },
  ratios: { hp: 1.1, str: 1.50679, int: 1.50679, cha: 1.50679, agi: 1.50679, wis: 1.130093, power: 0.012557 },
};
const g = (level: number, hp: number, init: number, n: number): Grade =>
  ({ level, hp, init, ap: 7, mp: 3, res: { n, e: 0, f: 0, w: 0, a: 0 } });
const abraknyde = { grades: [g(38, 440, 600, 4), g(41, 500, 660, 8), g(44, 560, 720, 12), g(47, 630, 780, 16), g(50, 690, 840, 20)] };

describe("the Songes scaling", () => {
  it.each([
    [60, 3600, 8, 7, 1076], [200, 6100, 8, 7, 4808], [1000, 29000, 8, 7, 36344], [5000, 280000, 8, 7, 275968],
  ])("a Songes Bouftou at level %i", (level, hp, ap, mp, init) => {
    expect(songeStats(bouftou, level)).toMatchObject({ level, hp, ap, mp, init, res: bouftou.res });
  });

  it("rounds to two significant figures, a half up", () => {
    expect([sigFig2(98), sigFig2(3149), sigFig2(3150), sigFig2(12345)]).toEqual([98, 3100, 3200, 12000]);
  });
});

describe("a card's stats at its level", () => {
  it("is the top grade by default", () => {
    expect(cardStats(abraknyde, undefined)).toMatchObject({ level: 50, hp: 690, init: 840 });
  });
  it("is the grade picked, and nothing for a level that is no grade", () => {
    expect(cardStats(abraknyde, { kind: "grade", level: 44 })).toMatchObject({ hp: 560, init: 720, res: { n: 12 } });
    expect(cardStats(abraknyde, { kind: "grade", level: 45 })).toBeNull();
  });
  it("is the scaling in the Songes, within its bounds, and nothing without a level or a scaling", () => {
    const m = { ...abraknyde, scale: bouftou };
    expect(cardStats(m, { kind: "songe", level: 60 })).toMatchObject({ level: 60, hp: 3600 });
    expect(cardStats(m, { kind: "songe", level: 12 })?.level).toBe(SONGE_MIN);
    expect(cardStats(m, { kind: "songe", level: 20000 })?.level).toBe(SONGE_MAX);
    expect(cardStats(m, { kind: "songe", level: null })).toBeNull();
    expect(cardStats(abraknyde, { kind: "songe", level: 60 })).toBeNull();
  });
  it("is nothing for a monster without grades", () => {
    expect(cardStats({}, undefined)).toBeNull();
    expect(cardStats({ grades: [] }, undefined)).toBeNull();
  });
});

describe("the Songes field", () => {
  it("takes a number within the Songes levels, nothing otherwise", () => {
    expect(["", "abc", "12", "60", "20000", "60.6"].map(clampSonge)).toEqual([null, null, 50, 60, 9999, 61]);
  });
});
