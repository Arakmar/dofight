import { afterEach, describe, expect, it } from "vitest";
import { bestElement, computeNumber, lineText } from "../src/damage";
import { setLang } from "../src/i18n";
import type { CardCombat } from "../src/levels";
import type { SpellEffect } from "../src/types";

const combat = { str: 200, int: 150, cha: 0, agi: 300, power: 20, fixed: 3, heal: 10, crit: 7, flat: { n: 0, e: 0, f: 5, w: 0, a: 0 } };
const at: CardCombat = { combat, level: 50, flatMult: 1, finalMult: 1 };
const line = (text: string, more: Partial<SpellEffect>): SpellEffect => ({ text, icon: 7, dispellable: false, ...more });
const nb = (s: string) => s.replace(/[  ]/g, " ");

afterEach(() => setLang("fr"));

describe("the damage formula", () => {
  it("adds the characteristic and the Puissance to the base, then the element's fixed damage", () => {
    // Feu: Intelligence 150 + Puissance 20; fixed 3 + Feu 5
    expect(computeNumber(46, { k: "d", el: "f" }, at, false)).toBe(46 + Math.floor(46 * 170 / 100) + 8);
    expect(computeNumber(46, { k: "d", el: "f" }, at, false)).toBe(132);
    // the critical fixed damage on a critical hit
    expect(computeNumber(56, { k: "d", el: "f" }, at, true)).toBe(166);
  });

  it("applies the Songes multipliers, fixed damage then total", () => {
    const songe: CardCombat = { ...at, flatMult: 1.02, finalMult: 1.43 };
    expect(computeNumber(46, { k: "d", el: "f" }, songe, false)).toBe(Math.floor((46 + 78 + Math.floor(8 * 1.02)) * 1.43));
  });

  it("heals with the Intelligence and the heals, or the best element's characteristic", () => {
    expect(computeNumber(10, { k: "h", el: "f" }, at, false)).toBe(35);
    // agility 300 is the highest
    expect(computeNumber(10, { k: "h", el: "best" }, at, false)).toBe(Math.floor(10 * 400 / 100) + 10);
  });

  it("grows a damage reduction with the level", () => {
    expect(computeNumber(8, { k: "r" }, at, false)).toBe(28);
  });

  it("finds the best and the worst element, Neutre and Terre sharing the Force", () => {
    expect(bestElement(combat, false)).toBe("a");
    expect(bestElement(combat, true)).toBe("w");
    expect(bestElement({ ...combat, agi: 0, str: 400 }, false)).toBe("n");
  });
});

describe("a line's text at the card's level", () => {
  const fire = line("46 à 54 dommages Feu", { n: [46, 54], k: "d", el: "f" });

  it("writes the computed numbers in the game's words, the base aside", () => {
    const r = lineText(fire, at, true);
    expect(r.text).toBe("132 à 153 dommages Feu");
    expect(nb(r.base!)).toBe("Base : 46 à 54");
  });

  it("writes its critical numbers on the same line", () => {
    const r = lineText({ ...fire, crit: { n: [56, 64] } }, at, true);
    expect(r.text).toBe("132 à 153 dommages Feu");
    expect(nb(r.crit!)).toBe("166 à 187");
  });

  it("names the best element before the critical part", () => {
    const best = line("46 à 54 dommages du meilleur élément", { n: [46, 54], k: "d", el: "best", crit: { n: [56, 64] } });
    const r = lineText(best, at, true);
    expect(nb(r.text)).toMatch(/^\d+ à \d+ dommages du meilleur élément \(Air\)$/);
    expect(nb(r.crit!)).toMatch(/^\d+ à \d+$/);
  });

  it("keeps a single value single, and a reduction's minus, critical too", () => {
    expect(lineText(line("8 dommages Feu", { n: [8, 8], k: "d", el: "f" }), at, true).text).toBe(`${8 + 13 + 8} dommages Feu`);
    const r = lineText(line("-8 dommages reçus", { n: [8, 8], k: "r", crit: { n: [10, 10] } }), at, true);
    expect(r.text).toBe("-28 dommages reçus");
    expect(r.crit).toBe("-35");
    expect(nb(r.base!)).toBe("Base : -8");
  });

  it("is today's text when the setting is off, or with no level, or for a line it does not cover", () => {
    expect(lineText({ ...fire, crit: { n: [56, 64] } }, at, false)).toEqual({ text: "46 à 54 dommages Feu" });
    expect(lineText(fire, null, true)).toEqual({ text: "46 à 54 dommages Feu" });
    expect(lineText(line("Dommages Feu : 10% PV", {}), at, true)).toEqual({ text: "Dommages Feu : 10% PV" });
    expect(lineText(line("Dommages Feu : 46 à 54", { n: [46, 54], k: "d", el: "f" }), at, true)).toEqual({ text: "Dommages Feu : 46 à 54" });
  });

  it("speaks English on an English client", () => {
    setLang("en");
    const r = lineText(line("46 to 54 Fire damage", { n: [46, 54], k: "d", el: "f", crit: { n: [56, 64] } }), at, true);
    expect(r.text).toBe("132 to 153 Fire damage");
    expect(nb(r.crit!)).toBe("166 to 187");
    expect(r.base).toBe("Base: 46 to 54");
  });
});

describe("review fixes (2026-12-12)", () => {
  it("writes an English critical range with « to », after a single value", () => {
    setLang("en");
    const r = lineText(line("11 Neutral damage", { n: [11, 11], k: "d", el: "n", crit: { n: [16, 17] } }), at, true);
    expect(nb(r.text)).toMatch(/^\d+ Neutral damage$/);
    expect(nb(r.crit!)).toMatch(/^\d+ to \d+$/);
  });

  it("writes a French critical range with « à », after a single value", () => {
    const r = lineText(line("11 dommages Neutre", { n: [11, 11], k: "d", el: "n", crit: { n: [16, 17] } }), at, true);
    expect(nb(r.crit!)).toMatch(/^\d+ à \d+$/);
  });

  it("adds the critical fixed damage to a critical-only line", () => {
    const only = line("15 dommages Feu", { n: [15, 15], k: "d", el: "f" });
    expect(lineText(only, at, true, true).text).toBe(`${15 + Math.floor(15 * 170 / 100) + 15} dommages Feu`);
  });

  it("keeps the game's single minus on a reduction range", () => {
    const r = lineText(line("-3 à 5 dommages reçus", { n: [3, 5], k: "r" }), at, true);
    expect(r.text).toBe(`-${3 + Math.floor(3 * 50 / 20)} à ${5 + Math.floor(5 * 50 / 20)} dommages reçus`);
  });
});

describe("a critical that only changes the numbers (owner, 2026-12-12)", () => {
  it("writes the critical's numbers when both lines start with them", () => {
    const r = lineText(line("-2 PA (1 tour)", { crit: { text: "-4 PA (1 tour)" } }), at, true);
    expect(r).toEqual({ text: "-2 PA (1 tour)", crit: "-4" });
  });

  it("writes the critical's whole line otherwise", () => {
    const r = lineText(line("Dommages Terre : 20% PV du lanceur", { crit: { text: "Dommages Terre : 30% PV du lanceur" } }), at, true);
    expect(r).toEqual({ text: "Dommages Terre : 20% PV du lanceur", crit: "Dommages Terre : 30% PV du lanceur" });
  });

  it("is today's text with the setting off or no level", () => {
    const e = line("-2 PA (1 tour)", { crit: { text: "-4 PA (1 tour)" } });
    expect(lineText(e, at, false)).toEqual({ text: "-2 PA (1 tour)" });
    expect(lineText(e, null, true)).toEqual({ text: "-2 PA (1 tour)" });
  });
});
