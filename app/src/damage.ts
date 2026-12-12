/** A spell line's numbers at the monster's level (owner, 2026-12-12; TODO F5): what the monster deals, before the
 * player's resistances. The damage formula: floor((base + floor(base × (characteristic + Puissance) / 100) +
 * floor(fixed × flatMult)) × finalMult), the multipliers 1 outside the Songes (levels.ts cardCombat); heals
 * floor(base × (100 + characteristic) / 100) + heals; a damage reduction grows with the level, base + floor(base ×
 * level / 20). To be checked in the game, like the Songes scaling. */
import { t } from "./i18n";
import type { CardCombat } from "./levels";
import type { Combat, Element, SpellEffect } from "./types";

const ORDER: Element[] = ["n", "e", "f", "w", "a"];
const STAT: Record<Element, keyof Combat> = { n: "str", e: "str", f: "int", w: "cha", a: "agi" };
const charOf = (c: Combat, e: Element) => c[STAT[e]] as number;

/** The element of the monster's highest (or lowest) characteristic; ties in the order Neutre, Terre, Feu, Eau, Air. */
export function bestElement(c: Combat, worst: boolean): Element {
  let pick = ORDER[0];
  for (const e of ORDER) {
    const v = charOf(c, e);
    if (worst ? v < charOf(c, pick) : v > charOf(c, pick)) pick = e;
  }
  return pick;
}

const elementOf = (el: SpellEffect["el"], c: Combat): Element =>
  el === "best" ? bestElement(c, false) : el === "worst" ? bestElement(c, true) : (el ?? "n");

/** One number of a line at the card's level. */
export function computeNumber(base: number, line: Pick<SpellEffect, "k" | "el">, at: CardCombat, critical: boolean): number {
  const c = at.combat;
  if (line.k === "r") return base + Math.floor((base * at.level) / 20);
  const e = elementOf(line.el, c);
  if (line.k === "h") return Math.floor((base * (100 + charOf(c, e))) / 100) + c.heal;
  const fixed = c.flat[e] + c.fixed + (critical ? c.crit : 0);
  return Math.floor((base + Math.floor((base * (charOf(c, e) + c.power)) / 100) + Math.floor(fixed * at.flatMult)) * at.finalMult);
}

// the numbers a line starts with, as the snapshot writes them: « 46 à 54 », « 8 », « -8 », « 46 to 54 »
const LEAD = /^(-?)(\d+)(?:( à | to )-?(\d+))?/;

/** A line's text at the card's level: the computed numbers in the game's words, the element named for a best or
 * worst element line, its critical numbers apart, and its base numbers for the tooltip. Today's text, untouched,
 * when the setting is off, when no level is sure, or for a line the formula does not cover. */
export function lineText(e: SpellEffect, at: CardCombat | null, computed: boolean, critical = false): { text: string; crit?: string; base?: string } {
  if (!computed || !at) return { text: e.text };
  // a line the formula does not cover, whose critical only changes its numbers (« -2 PA (1 tour) », « -4 PA »): the
  // critical's leading numbers when both lines start with theirs, else its whole line
  if (!e.n || !e.k) {
    const other = e.crit?.text;
    if (!other) return { text: e.text };
    const mine = LEAD.exec(e.text);
    const theirs = LEAD.exec(other);
    return { text: e.text, crit: mine && theirs && e.text.slice(mine[0].length) === other.slice(theirs[0].length) ? theirs[0] : other };
  }
  const lead = LEAD.exec(e.text);
  if (!lead || Number(lead[2]) !== e.n[0] || (lead[4] !== undefined && Number(lead[4]) !== e.n[1])) return { text: e.text };
  const sign = lead[1];
  // the range's word: the line's own, else the language's (a single value whose critical is a range)
  const between = lead[3] ?? ` ${t("spell.rangeWord")} `;
  // the sign once, before the first number, as the game writes it (« -3 à 5 dommages reçus »)
  const range = ([lo, hi]: [number, number], crit: boolean) => {
    const a = computeNumber(lo, e, at, crit);
    const b = computeNumber(hi, e, at, crit);
    return a === b ? `${sign}${a}` : `${sign}${a}${between}${b}`;
  };
  const named = e.el === "best" || e.el === "worst" ? ` (${t(`element.${elementOf(e.el, at.combat)}` as never)})` : "";

  // a critical-only line is itself a critical hit: its numbers take the critical fixed damage
  // the critical numbers apart: the sheet writes them after the game's critical icon
  return {
    text: range(e.n, critical) + e.text.slice(lead[0].length) + named,
    ...(e.crit?.n ? { crit: range(e.crit.n, true) } : {}),
    base: t("spell.base", { n: lead[0] }),
  };
}
