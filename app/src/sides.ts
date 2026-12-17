/** What a side window's page says when the panel (re)starts: its label, and whether the player dragged it away. */
export interface SideState {
  label: string;
  detached: boolean;
  /** A monster's card opened in that window (F7): the panel draws it again after a reload. */
  card?: CardOfWindow;
  /** A monster's stats sheet in that window (F18): detached, the panel keeps it live after a reload. */
  stats?: StatsOfWindow;
}

/** A monster's stats sheet in a side window (F18): which monster, as which card shows it (`inDungeon`: false in an
 * open sub-area, where a La Source monster is its Aventure self), at which level. Pinned beside the panel or a
 * card's window its level is that card's; detached, its own (owner, 2026-12-17). */
export interface StatsOfWindow {
  id: number;
  inDungeon: boolean;
  level?: import("./levels").CardLevel;
}

/** A monster's card in a window of its own (F7): which monster, from which place (its summary there, and the
 * monsters beside it, cardIn), and the level the player gave it in that window. */
export interface CardOfWindow {
  id: number;
  dungeon: number | null;
  /** The zone's French name, for a zone's summary (a guild expedition); null in a dungeon. */
  zone: string | null;
  here: number[];
  level?: import("./levels").CardLevel;
}

/** What a card's window asks a sheet for: one of its spells, chips or its « Succès ». */
export type CardSheetAsk = { spell: number } | { mechanic: string } | { songes: number } | { achievements: true } | { stats: true } | null;

/** The stats sheets a reload of the panel finds detached (their pages said so, « peek:state »): kept live from there. */
export function detachedStats(states: SideState[]): [string, StatsOfWindow][] {
  return states.filter((s) => s.detached && s.stats).map((s) => [s.label, s.stats!]);
}

/** Whose level a stats sheet's chip or Songes field sets (« stats:level » from window `from`): a detached sheet's own
 * (`owned`, the panel's registry); beside the panel (`side`), the panel card it was pinned from (`pinnedMonster`) or
 * the card's window it was pinned from (`cardLabel`); null otherwise. */
export function statsLevelTarget(
  from: string,
  side: string,
  pinnedMonster: number | null,
  cardLabel: string | null,
  owned: { has(label: string): boolean },
): { panel: number } | { card: string } | { own: string } | null {
  if (owned.has(from)) return { own: from };
  if (from !== side) return null;
  if (pinnedMonster !== null) return { panel: pinnedMonster };
  return cardLabel !== null ? { card: cardLabel } : null;
}

/** After the panel was reloaded (Ctrl+R): the side window the next sheets go to, and the detached ones (left to the
 * player, closed by their ✕). « peek » unless it was detached (it may not have answered yet: it is still the one);
 * otherwise (or when « peek » no longer exists) the first window left attached, or null when a new one has to be
 * made. A reload used to send the sheets to the detached « peek », which ignores them, or to a « peek » the player
 * had closed: no sheet at all until a restart (owner, 2026-11-22). */
export function sidesAfterReload(states: SideState[], peekExists = true): { side: string | null; detached: string[] } {
  const detached = states.filter((s) => s.detached).map((s) => s.label).sort();
  // « peek » closed by the player (detached, then its ✕): it is gone, never the one to send sheets to
  if (peekExists && !detached.includes("peek")) return { side: "peek", detached };
  const attached = states.filter((s) => !s.detached).map((s) => s.label).sort();
  return { side: attached[0] ?? null, detached };
}

/** The side windows still beside the panel after a reload: a sheet pinned before it stays on screen, but the new page
 * does not know it is shown, so its ✕ did nothing and a drag detached it unseen, leaving no sheets (Fable,
 * 2026-11-22). The panel hides them; the next sheet shows again where it should. */
export function attachedSides(states: SideState[]): string[] {
  return states.filter((s) => !s.detached).map((s) => s.label).sort();
}

/** True when a pinned sheet beside the panel has a size the panel did not give it: the player pulled an edge, and the
 * sheet comes off the panel as a drag takes it off (owner, 2026-11-24). `base` is its size once the panel placed it;
 * the panel's own size can still arrive after that, and scaling rounds a pixel or two, hence the margin. */
export function resizedByPlayer(base: { width: number; height: number }, now: { width: number; height: number }): boolean {
  return Math.abs(now.width - base.width) > 2 || Math.abs(now.height - base.height) > 2;
}
