/** How a monster's spells reach you: their range and its shape under each spell, and their order, the furthest reaching
 * first (walking with all its PM, then casting at its longest range, its area reaching further still; owner,
 * 2026-11-09: to pick where to end a turn). Walls, obstacles and line of sight are not counted. */
import { t } from "./i18n";
import type { IconName } from "./render/icons";
import { parseZone } from "./render/zone";
import type { Spell, SpellEffect } from "./types";

/** An effect that can land on a player: aimed at the enemies (or everyone), and not the monster summoning. */
const onYou = (e: SpellEffect) => (e.target === undefined || e.target === "enemies" || e.target === "all") &&
  !e.text.startsWith("Invoque");

/** A spell that can touch you (a hit, a removal, a state…); buffs, self heals and summons cannot. */
export const touchesYou = (sp: Spell): boolean => sp.effects.some(onYou);

/** How many cells an effect's area adds beyond the cell aimed at (Infinity: the whole map). */
function areaReach(zone: string | null | undefined): number {
  if (zone === "toute la carte") return Infinity;
  const z = parseZone(zone);
  if (!z) return 0;
  if (z.shape.endsWith("-inversé") || z.size >= 60) return Infinity;
  return z.shape === "rectangle" ? Math.max(z.size, z.second || 1) : z.size;
}

/** The area that reaches furthest among the effects that land on you, else any; null when there is none. */
export function mainZone(sp: Spell): string | null {
  const own = sp.effects.filter(onYou);
  const list = (own.length ? own : sp.effects).filter((e) => e.zone);
  return list.reduce<string | null>((best, e) => (best === null || areaReach(e.zone) > areaReach(best) ? e.zone! : best), null);
}

/** Cells from the monster where this spell can still touch you this turn; null when it cannot touch you. */
export function spellReach(sp: Spell, mp: number): number | null {
  if (!touchesYou(sp)) return null;
  const area = Math.max(0, ...sp.effects.filter(onYou).map((e) => areaReach(e.zone)));
  return mp + sp.rangeMax + area;
}

/** A monster's spells in the order its card lists them (owner, 2026-11-26): the damage first, then the moves (push,
 * pull, teleport, swap — the monster's own as well: it changes where it can hit from next), then the rest that can
 * touch you; each group the furthest reaching first. `calm`: what cannot touch you nor move anyone (a buff, a summon),
 * in the game's own order. */
export function spellOrder(spells: Spell[], mp: number): { listed: Spell[]; calm: Spell[] } {
  const damage = (s: Spell) => s.categories.some((c) => c.startsWith("dmg_")) && touchesYou(s);
  const move = (s: Spell) => s.categories.includes("move");
  // a move on itself has no reach on you: how far it can go, its PM and its range
  const reach = (s: Spell) => spellReach(s, mp) ?? mp + s.rangeMax;
  const byReach = (list: Spell[]) => [...list].sort((a, b) => reach(b) - reach(a));
  const dmg = spells.filter(damage);
  const moves = spells.filter((s) => !damage(s) && move(s));
  const other = spells.filter((s) => !damage(s) && !move(s) && touchesYou(s));
  const calm = spells.filter((s) => !damage(s) && !move(s) && !touchesYou(s));
  return { listed: [...byReach(dmg), ...byReach(moves), ...byReach(other)], calm };
}

/** 63 in the game's data is the whole map (a historical value): shown « ∞ » (owner, 2026-11-26). */
const ENDLESS_RANGE = 60;

/** The range as numbers: « 1–8 », « 6–∞ », « 3 ». */
export function rangeSpan(sp: Spell): string {
  // the whole map: « ∞ » alone, its minimum only when it is more than melee (« 6–∞ »), on the row and the sheet alike
  if (sp.rangeMax >= ENDLESS_RANGE) return sp.rangeMin > 1 ? `${sp.rangeMin}–∞` : "∞";
  return sp.rangeMin === sp.rangeMax ? String(sp.rangeMax) : `${sp.rangeMin}–${sp.rangeMax}`;
}

/** A spell's range on its row: numbers only, « 1–8 », « 1 » for melee, « 0 » on itself (owner, 2026-11-26: not « CaC »
 * or « soi »), « ∞ » for the whole map. */
export function rangeCaption(sp: Spell): string {
  return rangeSpan(sp);
}

/** How the range is shaped, for spells beyond melee: in a line, in a diagonal, without line of sight. */
export function rangeMarks(sp: Spell): { icon: IconName; label: string }[] {
  if (sp.rangeMax <= 1) return [];
  const marks: { icon: IconName; label: string }[] = [];
  if (sp.inLine) marks.push({ icon: "inLine", label: t("reach.inLine") });
  if (sp.inDiagonal) marks.push({ icon: "inDiagonal", label: t("reach.inDiagonal") });
  if (!sp.lineOfSight) marks.push({ icon: "noSight", label: t("reach.noSight") });
  return marks;
}

/** A state the monster must have, or must not have, to cast a spell: the Invulnérable family (F2 step 1, owner
 * 2026-12-15), the monster's own mode and the fact that decides whether the spell exists this turn. `state` is the
 * client's own name in the language of the snapshot; `condition` the casting condition it was read from. */
export interface Gate {
  state: string;
  has: boolean;
  condition: string;
}

// the casting conditions as the snapshot writes them, French and English (data/snapshot spells.json `conditions`):
// Invulnérable, Invulnérable en Mêlée, Invulnérable à Distance, and never Vulnérable, a state of its own
const GATES: [RegExp, boolean][] = [
  [/^Posséder l'état (Invulnérable(?: en Mêlée| à Distance)?)$/, true],
  [/^Ne pas posséder l'état (Invulnérable(?: en Mêlée| à Distance)?)$/, false],
  [/^Have the state (Invulnerable(?: in Close Combat| at Range)?)$/, true],
  [/^Do not have the state (Invulnerable(?: in Close Combat| at Range)?)$/, false],
];

/** The spell's gates, in the order of its conditions; [] when it has none. */
export function spellGate(sp: Spell): Gate[] {
  const out: Gate[] = [];
  for (const condition of sp.conditions) {
    for (const [re, has] of GATES) {
      const m = re.exec(condition.trim());
      if (m) {
        out.push({ state: m[1], has, condition });
        break;
      }
    }
  }
  return out;
}

/** The gates in words: « Seulement en état Invulnérable », « Seulement en état X, sans l'état Y ». */
export function gateText(gates: Gate[]): string {
  return gates
    .map((g, k) => t(k === 0 ? (g.has ? "gate.has" : "gate.hasNot") : g.has ? "gate.andHas" : "gate.andHasNot", { state: g.state }))
    .join("");
}

/** The casting conditions left once the gate has said its own (the sheet's « Condition de lancer »). */
export function castConditions(sp: Spell): string[] {
  const said = new Set(spellGate(sp).map((g) => g.condition));
  return sp.conditions.filter((c) => !said.has(c));
}

/** The monster's side: itself, its allies, their summons. */
const OWN_SIDE = new Set<SpellEffect["target"]>(["self", "allies", "ally_summons", "summons", "self_and_summons"]);
/** A loss on itself (« -2 PM », the price of a spell), but not a cut in the damage it takes, which is a bonus. */
const loss = (text: string) => /^\s*-/.test(text) && !/dommages reçus|damage received/i.test(text);

/** A spell that gives the monster's side a bonus the players can dispel (owner, 2026-12-15): an effect, the ones it
 * casts included, marked dispellable by the game, aimed at the monster's side, and not a loss. */
export function dispellableBoost(sp: Spell): boolean {
  const any = (list: SpellEffect[]): boolean =>
    list.some((e) => (e.dispellable && OWN_SIDE.has(e.target) && !loss(e.text)) || any(e.then ?? []));
  return any(sp.effects);
}
