/** A spell's sheet that follows the level of the card it was opened from (owner, 2026-12-12): the monster as the
 * panel shows it, the same spell found again when the grade changes its spell levels, and the sheet's effects
 * replaced in place (the side window keeps its size and place). */
import type { Monster, Spell } from "./types";

/** The monster as its card shows it: in an open sub-area (no dungeon), a La Source monster is its Aventure self
 * (panel.ts renderRoom). */
export function shownMonster(m: Monster, inDungeon: boolean): Monster {
  return !inDungeon && m.adventure ? { ...m, ...m.adventure } : m;
}

/** The game spell a spell key stands for (a level other than its last is grade × 1,000,000 + id). */
const gameSpell = (key: number, spells: Map<number, Spell>) => spells.get(key)?.spellId ?? key;

/** In a card's redrawn spells, the button of the same game spell as `oldKey` (at its new level); null when the new
 * grade has no such spell. */
export function retarget(box: ParentNode, oldKey: number, spells: Map<number, Spell>): HTMLElement | null {
  const want = gameSpell(oldKey, spells);
  for (const b of box.querySelectorAll<HTMLElement>(".sp[data-spell]")) {
    if (gameSpell(Number(b.dataset.spell), spells) === want) return b;
  }
  return null;
}

/** A shown sheet's effects replaced by those of `html` (the same sheet at another level); false when either has
 * none (then the whole sheet is drawn again). */
export function updateEffects(page: ParentNode, html: string): boolean {
  const old = page.querySelector(".effs");
  const holder = document.createElement("div");
  holder.innerHTML = html;
  const fresh = holder.querySelector(".effs");
  if (!old || !fresh) return false;
  old.replaceWith(fresh);
  return true;
}
