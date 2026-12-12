/** A monster's stats at one level: one of its grades, or in the Songes any level, scaled by the game data's
 * scaling (its reference grade and a ratio per characteristic). */
import type { Grade, Monster, Scale } from "./types";

/** The card's level: a grade's level, or a Songes level (null: none read for sure, the card keeps its ranges). */
export type CardLevel = { kind: "grade"; level: number } | { kind: "songe"; level: number | null };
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

/** The stats a card shows at its level; null when there is no sure one (the card keeps its ranges). By default,
 * the top grade. */
export function cardStats(m: Pick<Monster, "grades" | "scale">, at: CardLevel | undefined): LevelStats | null {
  const grades = m.grades ?? [];
  if (!at) return grades[grades.length - 1] ?? null;
  if (at.kind === "grade") return grades.find((g) => g.level === at.level) ?? null;
  if (at.level === null || !m.scale) return null;
  return songeStats(m.scale, Math.min(SONGE_MAX, Math.max(SONGE_MIN, at.level)));
}

/** What the player typed in the Songes field: a level within the Songes ones, null when it is no number. */
export function clampSonge(text: string): number | null {
  const n = Number(text.trim());
  if (!text.trim() || !Number.isFinite(n)) return null;
  return Math.min(SONGE_MAX, Math.max(SONGE_MIN, Math.round(n)));
}
