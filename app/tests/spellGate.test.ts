import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { setLang } from "../src/i18n";
import { castConditions, dispellableBoost, gateText, phaseChip, spellGate } from "../src/reach";
import { chipWidth, renderSpells } from "../src/render/monster";
import { renderSpellSheet } from "../src/render/spellSheet";
import type { Display, Spell, SpellEffect } from "../src/types";
import { monster, plain, spell } from "./fixtures";

// F2 step 1 (owner, 2026-12-15): a spell the monster casts only while Invulnérable, or only without it, says so on its
// row and at the top of its sheet; a spell giving a dispellable bonus on the monster's side gets the game's hourglass
// after its range marks (« toujours conserver le sablier »).

afterEach(() => setLang("fr"));

const ALL: Display = {
  roomSummary: true, thumbnails: true, tagsDanger: true, tagsMechanic: true,
  resistances: true, spells: true, spellBadges: true, details: true,
} as Display;
const everyIcon = (p: string) => `icons/${p}`;
const dom = (html: string) => {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div;
};
const hit: SpellEffect = { text: "36 à 40 dommages Feu", icon: 1, dispellable: false, target: "enemies" };
const gated = (id: number, conditions: string[], extra: Partial<Spell> = {}) =>
  spell({ id, name: `Sort ${id}`, rangeMin: 1, rangeMax: 6, effects: [hit], conditions, ...extra });

describe("spellGate: the Invulnérable family read off the conditions", () => {
  it("reads the four French forms, the state's name as the client writes it", () => {
    expect(spellGate(gated(1, ["Posséder l'état Invulnérable"]))).toEqual([{ state: "Invulnérable", has: true, condition: "Posséder l'état Invulnérable" }]);
    expect(spellGate(gated(1, ["Ne pas posséder l'état Invulnérable"]))).toEqual([{ state: "Invulnérable", has: false, condition: "Ne pas posséder l'état Invulnérable" }]);
    expect(spellGate(gated(1, ["Posséder l'état Invulnérable en Mêlée"]))[0]).toMatchObject({ state: "Invulnérable en Mêlée", has: true });
    expect(spellGate(gated(1, ["Ne pas posséder l'état Invulnérable à Distance"]))[0]).toMatchObject({ state: "Invulnérable à Distance", has: false });
  });

  it("reads the four English forms", () => {
    expect(spellGate(gated(1, ["Have the state Invulnerable"]))).toEqual([{ state: "Invulnerable", has: true, condition: "Have the state Invulnerable" }]);
    expect(spellGate(gated(1, ["Do not have the state Invulnerable"]))[0]).toMatchObject({ state: "Invulnerable", has: false });
    expect(spellGate(gated(1, ["Have the state Invulnerable in Close Combat"]))[0]).toMatchObject({ state: "Invulnerable in Close Combat", has: true });
    expect(spellGate(gated(1, ["Do not have the state Invulnerable at Range"]))[0]).toMatchObject({ state: "Invulnerable at Range", has: false });
  });

  it("leaves every other state alone: Vulnérable is a state of its own, Pesanteur is the player's doing", () => {
    for (const c of ["Posséder l'état Vulnérable", "Have the state Vulnerable", "Ne pas posséder l'état Pesanteur",
      "Do not have the state Gravity", "Posséder l'état Invulnérable Feu", "Ne pas posséder l'état Tanukouï San Phase II"]) {
      expect(spellGate(gated(1, [c])), c).toEqual([]);
    }
    expect(spellGate(gated(1, []))).toEqual([]);
  });

  it("keeps both gates of one spell, in the order of its conditions (Asservissement d'Erazal)", () => {
    const sp = gated(1, ["Posséder l'état Invulnérable en Mêlée", "Ne pas posséder l'état Invulnérable à Distance"]);
    expect(spellGate(sp).map((g) => [g.state, g.has])).toEqual([["Invulnérable en Mêlée", true], ["Invulnérable à Distance", false]]);
  });

  it("says it in words, French then English, combined cases included", () => {
    expect(gateText(spellGate(gated(1, ["Posséder l'état Invulnérable"])))).toBe("Seulement en état Invulnérable");
    expect(plain(gateText(spellGate(gated(1, ["Ne pas posséder l'état Invulnérable"]))))).toBe("Seulement sans l'état Invulnérable");
    expect(plain(gateText(spellGate(gated(1, ["Posséder l'état Invulnérable en Mêlée", "Ne pas posséder l'état Invulnérable à Distance"])))))
      .toBe("Seulement en état Invulnérable en Mêlée, sans l'état Invulnérable à Distance");
    setLang("en");
    expect(gateText(spellGate(gated(1, ["Have the state Invulnerable"])))).toBe("Only in the Invulnerable state");
    expect(gateText(spellGate(gated(1, ["Do not have the state Invulnerable"])))).toBe("Only without the Invulnerable state");
    expect(gateText(spellGate(gated(1, ["Have the state Invulnerable in Close Combat", "Do not have the state Invulnerable at Range"]))))
      .toBe("Only in the Invulnerable in Close Combat state, without the Invulnerable at Range state");
  });

  it("takes what the gate says out of the casting conditions, and keeps the rest", () => {
    const sp = gated(1, ["Ne pas posséder l'état Pesanteur", "Posséder l'état Invulnérable"]);
    expect(castConditions(sp)).toEqual(["Ne pas posséder l'état Pesanteur"]);
    expect(castConditions(gated(2, ["Posséder l'état Invulnérable"]))).toEqual([]);
  });
});

// §9 / §10 / §11 (owner, 2026-12-15): the gate has a column of its own before the name, on every row of a card that
// has a gated spell (empty on the others: cast in both), so the gates line up and the names start together.
describe("the gate on the spell's row", () => {
  const has = gated(1, ["Posséder l'état Invulnérable"]);
  const hasNot = gated(2, ["Ne pas posséder l'état Invulnérable"]);
  const free = gated(3, []);
  const spells = new Map([has, hasNot, free].map((s) => [s.id, s]));
  const mob = monster({ id: 9, name: "Glourséleste", spellIds: [1, 2, 3] });
  const row = (el: Element, id: number) => el.querySelector(`.sp[data-spell="${id}"]`)!;
  const cells = (el: Element) => [...el.children].map((c) => c.className || c.tagName.toLowerCase());

  it("puts the gate in a cell of its own before the name, plain or struck through, empty on an ungated spell", () => {
    const el = dom(renderSpells(mob, undefined, spells, ALL, everyIcon));
    expect(el.querySelector(".spellbox")!.hasAttribute("data-gate")).toBe(true);
    expect(cells(row(el, 1))).toEqual(["img", "gates", "spn", "cats", "rng"]);
    const plainMark = row(el, 1).querySelector(".gates > .gate")!;
    expect(plainMark.classList.contains("not")).toBe(false);
    expect(plainMark.querySelector("img")!.getAttribute("src")).toBe("icons/states/stateInvulnerable.webp");
    expect(row(el, 2).querySelector(".gates > .gate")!.classList.contains("not")).toBe(true);
    // the ungated spell keeps the cell, empty, so its name starts with the others
    expect(cells(row(el, 3))).toEqual(["img", "gates", "spn", "cats", "rng"]);
    expect(row(el, 3).querySelector(".gates")!.children.length).toBe(0);
    expect(row(el, 3).querySelector(".gates")!.hasAttribute("title")).toBe(false);
    // the name alone in its cell
    expect(row(el, 1).querySelector(".spn")!.innerHTML).toBe('<span class="spt">Sort 1</span>');
  });

  it("has no gate column on a card without a gated spell, the passive row included", () => {
    const el = dom(renderSpells(monster({ id: 9, name: "M", spellIds: [3] }), undefined, new Map([[3, free]]), ALL, everyIcon));
    expect(el.querySelector(".spellbox")!.hasAttribute("data-gate")).toBe(false);
    expect(el.querySelector(".spellbox")!.getAttribute("style")).toBeNull();
    expect(el.querySelector(".gates")).toBeNull();
    const withPassive = monster({ id: 9, name: "M", spellIds: [1], startSpellId: 3 });
    const el2 = dom(renderSpells(withPassive, undefined, new Map([[1, has], [3, free]]), ALL, everyIcon));
    expect(cells(el2.querySelector(".sp.passive")!)).toEqual(["img", "gates", "spn", "cats", "rng"]);
  });

  it("gives the whole cell one tooltip, hover preview on or off, and puts the gate after the name in the row's label", () => {
    for (const hoverPeek of [false, true]) {
      const el = dom(renderSpells(mob, undefined, spells, { ...ALL, hoverPeek }, everyIcon));
      expect(row(el, 1).querySelector(".gates")!.getAttribute("title")).toBe("Seulement en état Invulnérable");
      expect(plain(row(el, 2).querySelector(".gates")!.getAttribute("title"))).toBe("Seulement sans l'état Invulnérable");
      expect(row(el, 1).querySelectorAll(".gates [title]").length).toBe(0);
      expect(row(el, 1).getAttribute("aria-label")).toBe("Sort 1 · seulement en état Invulnérable · 1–6");
    }
    setLang("en");
    const en = gated(1, ["Do not have the state Invulnerable"]);
    const el = dom(renderSpells(mob, undefined, new Map([[1, en]]), ALL, everyIcon));
    expect(row(el, 1).querySelector(".gates")!.getAttribute("title")).toBe("Only without the Invulnerable state");
    expect(row(el, 1).getAttribute("aria-label")).toBe("Sort 1 · only without the Invulnerable state · 1–6");
  });

  it("shows three effect badges on a gated row as on any other, then two and « +N »", () => {
    const categories = ["dmg_f", "boost", "hinder", "move"];
    const a = gated(1, ["Posséder l'état Invulnérable"], { categories });
    const b = gated(3, [], { categories: ["dmg_f", "boost", "hinder"] });
    const el = dom(renderSpells(mob, undefined, new Map([[1, a], [3, b]]), ALL, everyIcon));
    expect(row(el, 1).querySelectorAll(".cats img").length).toBe(2);
    expect(row(el, 1).querySelector(".cats .more")!.textContent).toBe("+2");
    const three = gated(1, ["Posséder l'état Invulnérable"], { categories: ["dmg_f", "boost", "hinder"] });
    const el2 = dom(renderSpells(mob, undefined, new Map([[1, three]]), ALL, everyIcon));
    expect(row(el2, 1).querySelectorAll(".cats img").length).toBe(3);
    expect(row(el2, 1).querySelector(".cats .more")).toBeNull();
  });

  it("sizes the gate column to the card's widest gate: 14 px for the icon", () => {
    const el = dom(renderSpells(mob, undefined, spells, ALL, everyIcon));
    expect(el.querySelector(".spellbox")!.getAttribute("style")).toBe("--gate-w:14px");
  });
});

describe("the gate on the spell's sheet", () => {
  it("puts a warning line between the name and the range, and takes the condition out of « Condition de lancer »", () => {
    const sheet = dom(renderSpellSheet(gated(1, ["Posséder l'état Invulnérable", "Ne pas posséder l'état Pesanteur"]), everyIcon));
    const line = sheet.querySelector(".pname + .shape.warn.pgate")!;
    expect(plain(line.textContent)).toBe("Seulement en état Invulnérable");
    expect(line.querySelector("img")!.getAttribute("src")).toBe("icons/states/stateInvulnerable.webp");
    expect(line.nextElementSibling!.classList.contains("prange")).toBe(true);
    const cond = plain(sheet.querySelector(".pcond")!.textContent);
    expect(cond).toContain("Ne pas posséder l'état Pesanteur");
    expect(cond).not.toContain("Invulnérable");
    expect(cond).toContain("Condition de lancer"); // one left: the singular
  });

  it("drops the conditions block when the gate was its only line", () => {
    const sheet = dom(renderSpellSheet(gated(1, ["Ne pas posséder l'état Invulnérable"]), everyIcon));
    expect(sheet.querySelector(".pcond")).toBeNull();
    expect(sheet.querySelector(".pgate")!.classList.contains("not")).toBe(true);
  });

  it("has no gate line on an ungated spell", () => {
    expect(dom(renderSpellSheet(gated(1, ["Ne pas posséder l'état Pesanteur"]), everyIcon)).querySelector(".pgate")).toBeNull();
  });
});

describe("dispellableBoost: a bonus the players can take off", () => {
  const eff = (p: Partial<SpellEffect>): SpellEffect => ({ text: "+100 Puissance (2 tours)", icon: 1, dispellable: true, target: "self", ...p });
  const sp = (effects: SpellEffect[]) => spell({ id: 1, name: "S", effects });

  it("is a dispellable effect on the monster's side: itself, its allies, their summons", () => {
    for (const target of ["self", "allies", "ally_summons", "summons", "self_and_summons"] as const) {
      expect(dispellableBoost(sp([eff({ target })])), target).toBe(true);
    }
  });

  it("is not a bonus that cannot be dispelled, nor one on the players, nor one aimed at everyone", () => {
    expect(dispellableBoost(sp([eff({ dispellable: false })]))).toBe(false);
    for (const target of ["enemies", "all", "enemy_summons", undefined] as const) {
      expect(dispellableBoost(sp([eff({ target })])), String(target)).toBe(false);
    }
  });

  it("is not a loss on itself (« -2 PM »), but a cut in the damage it takes is a bonus", () => {
    expect(dispellableBoost(sp([eff({ text: "-2 PM (1 tour)" })]))).toBe(false);
    expect(dispellableBoost(sp([eff({ text: "-1 PA (1 tour)" })]))).toBe(false);
    expect(dispellableBoost(sp([eff({ text: "-30 dommages reçus (2 tours)" })]))).toBe(true);
    expect(dispellableBoost(sp([eff({ text: "-30 damage received (2 turns)" })]))).toBe(true);
  });

  it("looks into the effects a spell casts", () => {
    expect(dispellableBoost(sp([{ ...hit, then: [eff({})] }]))).toBe(true);
  });
});

describe("the hourglass on the spell's row", () => {
  const boost: SpellEffect = { text: "+100 Puissance (2 tours)", icon: 1, dispellable: true, target: "self" };
  const far = spell({ id: 1, name: "Loin", rangeMin: 2, rangeMax: 8, inLine: true, inDiagonal: true, lineOfSight: false, effects: [hit, boost] });
  const near = spell({ id: 2, name: "Près", rangeMin: 0, rangeMax: 0, effects: [boost] });
  const none = spell({ id: 3, name: "Rien", rangeMin: 1, rangeMax: 5, effects: [hit] });
  const spells = new Map([far, near, none].map((s) => [s.id, s]));
  const mob = monster({ id: 9, name: "M", spellIds: [1, 2, 3] });
  const row = (el: Element, id: number) => el.querySelector(`.sp[data-spell="${id}"]`)!;

  it("comes last after the range marks, at the end of the row (never dropped), with its tooltip and label", () => {
    const el = dom(renderSpells(mob, undefined, spells, ALL, everyIcon));
    const marks = [...row(el, 1).querySelectorAll(".mks > *")];
    expect(marks.length).toBe(4);
    const glass = marks[3];
    expect(row(el, 1).lastElementChild!.classList.contains("mks")).toBe(true);
    expect(glass.classList.contains("disp")).toBe(true);
    expect(glass.getAttribute("title")).toBe("Désenvoûtable");
    expect(glass.querySelector("img")!.getAttribute("src")).toBe("icons/spell/dispell/1.webp");
    expect(row(el, 1).getAttribute("aria-label")).toBe("Loin · 2–8 · En ligne · En diagonale · Sans ligne de vue · désenvoûtable");
    expect(row(el, 2).querySelector(".mks .disp")).not.toBeNull(); // on itself: no range mark, the hourglass alone
    expect(row(el, 3).querySelector(".disp")).toBeNull();
  });

  it("says it in English", () => {
    setLang("en");
    const el = dom(renderSpells(mob, undefined, spells, ALL, everyIcon));
    expect(row(el, 2).querySelector(".disp")!.getAttribute("title")).toBe("Dispellable");
    expect(row(el, 2).getAttribute("aria-label")).toBe("Près · 0 · dispellable");
  });

  it("tells the card how many marks its widest row has, the folded rows included, so the column fits them all", () => {
    const box = (ids: number[], list: Spell[]) =>
      dom(renderSpells(monster({ id: 9, name: "M", spellIds: ids }), undefined, new Map(list.map((s) => [s.id, s])), ALL, everyIcon)).querySelector(".spellbox")!;
    expect(box([1, 2, 3], [far, near, none]).getAttribute("data-mks")).toBe("4");
    expect(box([2, 3], [near, none]).getAttribute("data-mks")).toBe("1"); // the hourglass alone
    const two = spell({ id: 5, name: "Deux", rangeMin: 2, rangeMax: 8, inLine: true, effects: [hit, boost] });
    expect(box([5], [two]).getAttribute("data-mks")).toBe("2");
    // no row with a mark: no column, and no cell on its rows
    const bare = box([3], [none]);
    expect(bare.hasAttribute("data-mks")).toBe(false);
    expect(bare.querySelector(".mks")).toBeNull();
    const three = spell({ id: 6, name: "Trois", rangeMin: 2, rangeMax: 8, inLine: true, lineOfSight: false, effects: [hit, boost] });
    // the seventh row, folded under « + N autres sorts », still counts
    const fillers = [11, 12, 13, 14, 15, 16].map((id) => spell({ id, name: `F${id}`, rangeMin: 1, rangeMax: 9, effects: [hit] }));
    expect(box([...fillers.map((f) => f.id), 6], [...fillers, three]).getAttribute("data-mks")).toBe("3");
  });

  it("puts the gate after the name in the label, the hourglass last", () => {
    const both = spell({ ...far, id: 4, conditions: ["Posséder l'état Invulnérable"] });
    const el2 = dom(renderSpells(monster({ id: 9, name: "M", spellIds: [4] }), undefined, new Map([[4, both]]), ALL, everyIcon));
    expect(row(el2, 4).getAttribute("aria-label")).toBe("Loin · seulement en état Invulnérable · 2–8 · En ligne · En diagonale · Sans ligne de vue · désenvoûtable");
  });
});

// What gives way on a narrow panel (owner, 2026-12-15): the name ellipsises, then the effect badges go; the gate, the
// range, the range marks and the hourglass never do. Measured in the panel's page, see the commit.
describe("a narrow panel keeps the gate, the range, its marks and the hourglass", () => {
  const css = readFileSync("src/styles.css", "utf8");

  it("draws every small icon of a row at 14 px: the gate, the effect badges, the range marks, the hourglass", () => {
    expect(css).toContain(".gate img{width:14px;height:14px}");
    expect(css).toContain(".spells .cats img{width:14px;height:14px}");
    expect(css).toMatch(/\.mks \.ic\{width:14px;height:14px/);
    expect(css).toMatch(/\.mks \.disp img\{width:14px;height:14px/);
    expect(css).toContain(".spells .sp>img,.spells .sp>.abbr{width:24px;height:24px"); // the face stays 24 px
  });

  it("leaves the struck icon as it is under its bar: no opacity, no filter", () => {
    expect(css).not.toMatch(/\.gate\.not[^{]*\{[^}]*(opacity|filter)/);
    expect(css).toMatch(/\.gate\.not::after\{[^}]*transform:rotate\(45deg\)/);
  });

  it("lays the row out by the card's columns: the gate's before the name, the marks' last, each only when used", () => {
    expect(css).toMatch(/\.spells \.sp\{display:grid;grid-template-columns:24px var\(--gate-col,\) minmax\(var\(--name-min,0px\),1fr\) auto 3\.3em var\(--mks-w,\);/);
    expect(css).toContain('.spellbox[data-mks="1"]{--mks-w:14px}');
    expect(css).toContain('.spellbox[data-mks="2"]{--mks-w:29px}');
    expect(css).toContain('.spellbox[data-mks="3"]{--mks-w:44px}');
    expect(css).toContain('.spellbox[data-mks="4"]{--mks-w:59px}');
    // the gate's cell may not grow past its column; the name ellipsises
    expect(css).toMatch(/\.gates\{[^}]*min-width:0/);
    expect(css).toMatch(/\.gate\{[^}]*flex:none/);
    expect(css).toMatch(/\.spt\{[^}]*overflow:hidden;text-overflow:ellipsis/);
  });

  it("hides only the effect badges under the card's own width, the columns re-laid so the range keeps its place", () => {
    expect(css).toMatch(/\.spells\{[^}]*container-type:inline-size/);
    const box = (list: Spell[], start?: number) =>
      dom(renderSpells(monster({ id: 9, name: "M", spellIds: list.map((s) => s.id), startSpellId: start }), undefined, new Map(list.map((s) => [s.id, s])), ALL, everyIcon)).querySelector(".spellbox")!;
    const plainOne = spell({ id: 1, name: "A", rangeMin: 1, rangeMax: 5, effects: [hit] });
    const inLine = spell({ id: 2, name: "B", rangeMin: 1, rangeMax: 5, inLine: true, effects: [hit] });
    const inv = gated(3, ["Posséder l'état Invulnérable"]);
    // 140 px of fixed parts and 36 of name; the gate's column and the marks' add theirs and a gap each
    expect(box([plainOne]).getAttribute("data-cut")).toBe("180");
    expect(box([plainOne, inLine]).getAttribute("data-cut")).toBe("200"); // + 14 + 7
    expect(box([inv, inLine]).getAttribute("data-cut")).toBe("220"); // + 21 + 21
    for (let cut = 180; cut <= 310; cut += 10) {
      expect(css, `${cut}`).toContain(`@container (max-width:${cut}px){.spellbox[data-cut="${cut}"] .spells .sp{grid-template-columns:24px var(--gate-col,) minmax(var(--name-min,0px),1fr) 3.3em var(--mks-w,)}.spellbox[data-cut="${cut}"] .spells .cats{display:none}}`);
    }
    expect(css).not.toMatch(/\.(gates|gate|mks|mk|rng|disp|spn|spt|ph)\b[^{]*\{[^}]*display:none/);
  });
});

// F2 step 2 (owner, 2026-12-15): a boss's phases. The snapshot's builder writes the spell's `gate` (the Invulnérable
// family and the phases, complemented within their family) and takes it out of the conditions; the app reads it, and
// falls back to the strings for an older snapshot. The chip goes in the gate's slot: « P1 », « P2–3 », « P1·3 », the
// Exécrabe's phases by name.
describe("the phase gates from the snapshot's `gate`", () => {
  const phased = (id: number, gate: Spell["gate"], conditions: string[] = [], extra: Partial<Spell> = {}) =>
    spell({ id, name: `Sort ${id}`, rangeMin: 1, rangeMax: 6, effects: [hit], conditions, gate, ...extra });

  it("reads the field rather than the strings, and leaves the conditions as the builder trimmed them", () => {
    const sp = phased(1, [{ phases: ["1"] }], ["Ne pas posséder l'état Trahison"]);
    expect(spellGate(sp)).toEqual([{ phases: ["1"] }]);
    expect(castConditions(sp)).toEqual(["Ne pas posséder l'état Trahison"]);
    const inv = phased(2, [{ state: "Invulnérable", has: false }]);
    expect(gateText(spellGate(inv)).replaceAll("’", "'")).toBe("Seulement sans l'état Invulnérable");
    expect(castConditions(inv)).toEqual([]);
  });

  it("writes the chip: a phase, a run of phases, phases apart, a name, before the first phase", () => {
    expect(phaseChip({ phases: ["1"] })).toBe("P1");
    expect(phaseChip({ phases: ["2", "3"] })).toBe("P2–3");
    expect(phaseChip({ phases: ["1", "3"] })).toBe("P1·3");
    expect(phaseChip({ phases: ["1", "2", "4"] })).toBe("P1–2·4");
    expect(phaseChip({ phases: ["Coquillage"], named: true })).toBe("Coquillage");
    expect(phaseChip({ phases: [], named: true })).toBe("Début");
    setLang("en");
    expect(phaseChip({ phases: [], named: true })).toBe("Start");
  });

  it("says it in words, French then English", () => {
    const say = (gate: Spell["gate"]) => plain(gateText(spellGate(phased(1, gate))));
    expect(say([{ phases: ["1"] }])).toBe("Seulement en phase 1");
    expect(say([{ phases: ["2", "3"] }])).toBe("Seulement en phases 2 et 3");
    expect(say([{ phases: ["1", "2", "4"] }])).toBe("Seulement en phases 1, 2 et 4");
    expect(say([{ phases: ["Perle"], named: true }])).toBe("Seulement en phase Perle");
    expect(say([{ phases: [], named: true }])).toBe("Seulement avant la première phase");
    expect(say([{ state: "Invulnérable", has: true }, { phases: ["2"] }])).toBe("Seulement en état Invulnérable, en phase 2");
    setLang("en");
    expect(say([{ phases: ["1"] }])).toBe("Only in phase 1");
    expect(say([{ phases: ["1", "3"] }])).toBe("Only in phases 1 and 3");
    expect(say([{ phases: ["Pearl"], named: true }])).toBe("Only in the Pearl phase");
    expect(say([{ phases: [], named: true }])).toBe("Only before the first phase");
  });

  const mob = monster({ id: 9, name: "Belladone", spellIds: [1, 2, 3] });
  const row = (el: Element, id: number) => el.querySelector(`.sp[data-spell="${id}"]`)!;

  it("puts the chip in the gate's cell before the name, the cell's tooltip and the row's label in words", () => {
    const a = phased(1, [{ phases: ["1", "3"] }], [], { categories: ["dmg_f", "boost", "hinder", "move"] });
    const b = phased(2, [{ state: "Invulnérable", has: true }]);
    const c = phased(3, undefined);
    for (const hoverPeek of [false, true]) {
      const el = dom(renderSpells(mob, undefined, new Map([a, b, c].map((s) => [s.id, s])), { ...ALL, hoverPeek }, everyIcon));
      const chip = row(el, 1).querySelector(".gates > .gate.ph")!;
      expect(chip.textContent).toBe("P1·3");
      expect(chip.hasAttribute("title")).toBe(false);
      expect(row(el, 1).querySelector(".gates")!.getAttribute("title")).toBe("Seulement en phases 1 et 3");
      expect(chip.querySelector("img")).toBeNull();
      expect(chip.classList.contains("not")).toBe(false);
      expect(row(el, 1).getAttribute("aria-label")).toBe("Sort 1 · seulement en phases 1 et 3 · 1–6");
      // a gated row keeps three places: two badges, then « +2 »
      expect(row(el, 1).querySelectorAll(".cats img").length).toBe(2);
      expect(row(el, 1).querySelector(".cats .more")!.textContent).toBe("+2");
      // the Invulnérable mark from the field, as from the strings
      expect(row(el, 2).querySelector(".gates > .gate img")!.getAttribute("src")).toBe("icons/states/stateInvulnerable.webp");
      expect(row(el, 2).querySelector(".gate.ph")).toBeNull();
      expect(row(el, 3).querySelector(".gates")!.children.length).toBe(0);
    }
    setLang("en");
    const el = dom(renderSpells(mob, undefined, new Map([[1, phased(1, [{ phases: ["Pearl"], named: true }])]]), ALL, everyIcon));
    expect(row(el, 1).querySelector(".gate.ph.named")!.textContent).toBe("Pearl");
    expect(row(el, 1).getAttribute("aria-label")).toBe("Sort 1 · only in the Pearl phase · 1–6");
  });

  it("says it at the top of the sheet, the chip with the words, and keeps the other conditions at the bottom", () => {
    const sheet = dom(renderSpellSheet(phased(1, [{ phases: ["2"] }], ["Ne pas posséder l'état Trahison"]), everyIcon));
    const line = sheet.querySelector(".pname + .shape.warn.pgate")!;
    expect(line.querySelector(".gate.ph")!.textContent).toBe("P2");
    expect(plain(line.textContent)).toBe("P2Seulement en phase 2");
    expect(line.querySelector("img")).toBeNull();
    expect(line.classList.contains("not")).toBe(false);
    expect(plain(sheet.querySelector(".pcond")!.textContent)).toContain("Ne pas posséder l'état Trahison");
    expect(dom(renderSpellSheet(phased(2, [{ phases: ["1"] }]), everyIcon)).querySelector(".pcond")).toBeNull();
  });

  it("sizes the gate column to the card's widest gate, the icon and the chip 3 px apart, 56 px at most", () => {
    const box = (list: Spell[]) =>
      dom(renderSpells(monster({ id: 9, name: "M", spellIds: list.map((s) => s.id) }), undefined, new Map(list.map((s) => [s.id, s])), ALL, everyIcon)).querySelector(".spellbox")!;
    const width = (el: Element) => Number(/^--gate-w:(\d+)px/.exec(el.getAttribute("style") ?? "")![1]);
    const p1 = phased(1, [{ phases: ["1"] }]);
    const p13 = phased(2, [{ phases: ["1", "3"] }]);
    const inv = phased(3, [{ state: "Invulnérable", has: true }]);
    const both = phased(4, [{ state: "Invulnérable", has: true }, { phases: ["2"] }]);
    const shell = phased(5, [{ phases: ["Coquillage"], named: true }]);
    expect(width(box([p1]))).toBe(chipWidth("P1"));
    expect(width(box([p1, p13]))).toBe(chipWidth("P1·3"));
    expect(width(box([p1, inv]))).toBe(Math.max(14, chipWidth("P1")));
    expect(width(box([both, p13]))).toBe(14 + 3 + chipWidth("P2"));
    expect(width(box([shell, p1]))).toBe(56);
    // only a chip by name may give way, down to 32 px, after the names keep their first letters
    expect(box([shell, p1]).getAttribute("style")).toBe("--gate-w:56px;--gate-min:32px");
    expect(box([shell, p1]).hasAttribute("data-gate-cut")).toBe(true);
    expect(box([both, p13]).hasAttribute("data-gate-cut")).toBe(false);
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toContain(".spellbox[data-gate]{--gate-col:var(--gate-w)}");
    expect(css).toContain(".spellbox[data-gate-cut]{--gate-col:minmax(var(--gate-min),var(--gate-w));--name-min:1.4em}");
    // icon first, then the chip, in one cell, one tooltip for the whole
    const cell = box([both]).querySelector(".gates")!;
    expect([...cell.children].map((c) => c.className)).toEqual(["gate", "gate ph"]);
    expect(plain(cell.getAttribute("title"))).toBe("Seulement en état Invulnérable, en phase 2");
    // a chip is at least 18 px, wider with its text
    expect(chipWidth("P1")).toBeGreaterThanOrEqual(18);
    expect(chipWidth("P2–3")).toBeGreaterThan(chipWidth("P1"));
    expect(chipWidth("Coquillage")).toBeGreaterThan(56);
  });

  it("draws the chip as an inverted neutral pill, never faded, a long name cut inside it", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const rule = css.match(/\.gate\.ph\{([^}]*)\}/)![1];
    for (const decl of ["height:14px", "min-width:18px", "padding:0 4px", "border-radius:4px", "background:color-mix(in srgb,var(--fg) 86%,var(--bg))",
      "color:rgb(var(--win))", "font-size:10.5px", "font-weight:800", "line-height:14px", "font-variant-numeric:tabular-nums", "white-space:nowrap"]) {
      expect(rule, decl).toContain(decl);
    }
    expect(css).toMatch(/\.gate\.ph\.named\{[^}]*text-overflow:ellipsis/);
    expect(css).not.toMatch(/\.(sp\.off|off)[^{]*\.(gates|gate|ph)\b[^{]*\{[^}]*opacity/);
    expect(css).not.toMatch(/\.ph\b[^{]*\{[^}]*display:none/);
  });
});
