/** A monster's stats at one level: one of its grades, or in the Songes any level, scaled by the game data's
 * scaling (its reference grade and a ratio per characteristic). */
import type { Combat, Grade, Monster, Scale } from "./types";

/** The card's level: one of its grades, by its place (several grades often share a level: the Gelée Royale
 * Bleuet's five are all level 60), or a Songes level (null: none read for sure, the card keeps its ranges). */
export type CardLevel = { kind: "grade"; index: number } | { kind: "songe"; level: number | null };
/** What the card shows at a level. */
export type LevelStats = Grade;

/** The Songes levels the scaling holds for: below 50 it runs away (a Bouftou at level 1 would have 670,000 HP). */
export const SONGE_MIN = 50;
export const SONGE_MAX = 9999;

/** Two significant figures, a half up: 98 stays, 3149 → 3100, 3150 → 3200, 12345 → 12000. */
export function sigFig2(n: number): number {
  if (n === 0) return 0;
  const digits = Math.ceil(Math.log10(Math.abs(n)));
  if (digits <= 2) return n;
  const unit = 10 ** (digits - 2);
  const r = n / unit;
  return (r % 1 >= 0.5 ? Math.ceil(r) : Math.floor(r)) * unit;
}

/** A monster scaled to a Songes level. */
export function songeStats(scale: Scale, level: number): LevelStats {
  const reference = Math.min(scale.level, level);
  const base = Math.max(200, reference);
  const effective = base + 0.4 * (level - base);
  const hp = Math.max(1, sigFig2(Math.floor(scale.hp * (effective / reference) ** 1.625)));
  const bonus = reference < 200 ? Math.round((200 - reference) / 50) : 0;
  const stat = (ratio: number) => Math.round(ratio * level ** 1.26 + 7);
  const { str, int, cha, agi } = scale.ratios;
  return {
    level, hp, ap: scale.ap + bonus, mp: scale.mp + bonus, res: scale.res,
    init: scale.initBonus + stat(str) + stat(int) + stat(cha) + stat(agi),
  };
}

/** The grade a card shows by default: the lowest level, the first of equals (the game's grade 1 when grades share a
 * level), the one met most often (owner, 2026-12-15: « grade minimum, idem pour les lvl des mobs »). It was the top
 * grade; a grade the player clicks, or one read on screen, still wins (CardLevel). */
export function defaultGrade(grades: Grade[]): number {
  let best = 0;
  grades.forEach((g, i) => {
    if (g.level < grades[best].level) best = i;
  });
  return best;
}

/** The grades worth a choice: one of each set of identical grades (the first), in order. 2,175 monsters have only
 * identical grades: nothing changes from one to the other, so their card offers no choice (Fable's review,
 * 2026-12-12). */
export function distinctGrades(grades: Grade[]): number[] {
  const seen = new Set<string>();
  return grades.flatMap((g, i) => {
    const key = JSON.stringify(g);
    if (seen.has(key)) return [];
    seen.add(key);
    return [i];
  });
}

/** The grade a level read on screen stands for: only when exactly one grade has it. */
export function gradeOfLevel(grades: Grade[], level: number): number | null {
  const at = grades.flatMap((g, i) => (g.level === level ? [i] : []));
  return at.length === 1 ? at[0] : null;
}

/** The stats a card shows at its level; null when there is no sure one (the card keeps its ranges). By default,
 * the lowest grade (defaultGrade). */
export function cardStats(m: Pick<Monster, "grades" | "scale">, at: CardLevel | undefined): LevelStats | null {
  const grades = m.grades ?? [];
  if (!grades.length && at?.kind !== "songe") return null;
  if (!at) return grades[defaultGrade(grades)];
  if (at.kind === "grade") return grades[at.index] ?? null;
  if (at.level === null || !m.scale) return null;
  const stats = songeStats(m.scale, Math.min(SONGE_MAX, Math.max(SONGE_MIN, at.level)));
  // the Songes start from the reference grade: its spell levels
  return m.scale.spellIds ? { ...stats, spellIds: m.scale.spellIds } : stats;
}

/** What a card's damage is computed with at its level (damage.ts): a grade's characteristics, multipliers 1; at a
 * Songes level, the game data's scaling: the characteristics as songeStats, Puissance 2 per level past the reference,
 * fixed damage 1 per 5 levels in every element, and two multipliers (fixed damage, then the total). Null when no
 * level is sure or the monster has no characteristics. */
export interface CardCombat {
  combat: Combat;
  level: number;
  flatMult: number;
  finalMult: number;
}

export function cardCombat(m: Pick<Monster, "grades" | "scale">, at: CardLevel | undefined): CardCombat | null {
  if (at?.kind !== "songe") {
    const grades = m.grades ?? [];
    const g = at ? grades[at.index] : grades[defaultGrade(grades)];
    return g?.combat ? { combat: g.combat, level: g.level, flatMult: 1, finalMult: 1 } : null;
  }
  const scale = m.scale;
  if (at.level === null || !scale?.combat) return null;
  const level = Math.min(SONGE_MAX, Math.max(SONGE_MIN, at.level));
  const reference = Math.min(scale.level, level);
  const delta = level - reference;
  const stat = (ratio: number) => Math.round(ratio * level ** 1.26 + 7);
  const flat = Math.round(delta / 5);
  return {
    combat: {
      ...scale.combat, str: stat(scale.ratios.str), int: stat(scale.ratios.int), cha: stat(scale.ratios.cha), agi: stat(scale.ratios.agi),
      power: 2 * delta, fixed: 0, flat: { n: flat, e: flat, f: flat, w: flat, a: flat },
    },
    level,
    flatMult: 1 + Math.round(delta / 20) / 100,
    finalMult: 1 + Math.max(0, Math.round((200 - reference) / 4)) / 100,
  };
}

/** What the player typed in the Songes field: a level within the Songes ones, null when it is no number. */
export function clampSonge(text: string): number | null {
  const n = Number(text.trim());
  if (!text.trim() || !Number.isFinite(n)) return null;
  return Math.min(SONGE_MAX, Math.max(SONGE_MIN, Math.round(n)));
}

/** The level a card takes from a group tooltip: in a Songe a Songes level (under the Songes ones it is a
 * misreading, « (6) » for « (68) »: none); outside one (Songe mode on in the world) a grade, when exactly one has
 * that level; undefined: the card keeps its default. */
export function readLevel(level: number | null, dreaming: boolean, grades: Grade[]): CardLevel | undefined {
  if (dreaming) return { kind: "songe", level: level !== null && level >= SONGE_MIN ? level : null };
  const index = level === null ? null : gradeOfLevel(grades, level);
  return index === null ? undefined : { kind: "grade", index };
}
