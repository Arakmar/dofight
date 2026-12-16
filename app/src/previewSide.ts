export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The space between the overlay and a window beside it, in CSS pixels (times the screen scale for physical ones). */
export const GAP = 4;

/** Where the preview window goes: beside the overlay, on the side of the screen with more room, kept on screen.
 * `gap`: the space left between them (in the same units as the rects). */
export function previewRect(overlay: Rect, screen: Rect, gap = 0): Rect {
  const spaceLeft = overlay.x - screen.x;
  const spaceRight = screen.x + screen.width - (overlay.x + overlay.width);
  let x = spaceLeft >= spaceRight ? overlay.x - gap - overlay.width : overlay.x + overlay.width + gap;
  x = Math.min(Math.max(x, screen.x), screen.x + screen.width - overlay.width);
  return { x, y: overlay.y, width: overlay.width, height: overlay.height };
}

/** A sheet beside another window than the panel (the settings' example, a monster's card in its own window, F7): on
 * the side away from the panel, or on the other side when it does not fit there (a card window dragged to the screen's
 * edge: its sheet covered it); kept on screen. The sheet is as wide as `base`. A side that would cover one of `avoid`
 * (the other cards' windows, beside it: Fable, 2026-12-16) is taken only when the other one is no better. */
export function awayFromPanel(base: Rect, panelX: number, screen: Rect, gap: number, avoid: Rect[] = []): number {
  const right = base.x + base.width + gap;
  const left = base.x - base.width - gap;
  const fits = (x: number) => x >= screen.x && x + base.width <= screen.x + screen.width;
  const covers = (x: number) => avoid.some((o) => x < o.x + o.width && o.x < x + base.width && base.y < o.y + o.height && o.y < base.y + base.height);
  const [first, second] = panelX < base.x ? [right, left] : [left, right];
  const good = (x: number) => fits(x) && !covers(x);
  const x = good(first) ? first : good(second) ? second : fits(first) || !fits(second) ? first : second;
  return Math.min(Math.max(x, screen.x), screen.x + screen.width - base.width);
}

/** Where a monster's card opened in its own window goes (F7): beside the panel one step further out than the sheets
 * (`near` is where a sheet goes), so the sheets shown beside the panel do not cover it; then further out, one card's
 * width at a time, past the cards already open (`others`); when none of those places is free on screen, the first
 * one, `cascade` lower than the lowest card there. `y` is where its row puts it. */
export function cardPlace(panel: Rect, near: Rect, screen: Rect, gap: number, height: number, y: number, others: Rect[], cascade: number): { x: number; y: number } {
  const step = (near.width + gap) * (near.x < panel.x ? -1 : 1);
  const onScreen = (x: number) => x >= screen.x && x + near.width <= screen.x + screen.width;
  const overlaps = (x: number, top: number) => others.some((o) => x < o.x + o.width && o.x < x + near.width && top < o.y + o.height && o.y < top + height);
  for (let x = near.x + step; onScreen(x); x += step) if (!overlaps(x, y)) return { x, y };
  const first = Math.min(Math.max(near.x + step, screen.x), screen.x + screen.width - near.width);
  const below = others.filter((o) => o.x < first + near.width && first < o.x + o.width).reduce((m, o) => Math.max(m, o.y + cascade), y);
  return { x: first, y: Math.min(below, screen.y + screen.height - height) };
}

/** A sheet narrower than the panel (« Succès », owner 2026-11-25): `width` at most, never wider than `side`. A sheet
 * on the panel's left keeps its edge next to the panel (at `panelX`); one on the right is cut from its far edge. */
export function narrowed(side: Rect, panelX: number, width: number): Rect {
  const w = Math.min(side.width, width);
  return { ...side, x: side.x < panelX ? side.x + side.width - w : side.x, width: w };
}

/** A sheet wider than the panel (a spell's sheet and its drawing, owner 2026-11-26): `width`, its edge still next to
 * the panel, and kept on `screen` (on the left it grows away from the panel, on the right too).
 * With `panel` given: kept off the panel. The side was picked for the panel's width; a 420 px sheet with less room
 * than that on its side was pushed back onto the panel to stay on screen (Fable's review, 2026-11-27). It goes to the
 * other side when it fits there, else to the side where it covers the panel least. */
export function widened(side: Rect, panelX: number, width: number, screen: Rect, panel?: Rect, gap = 0): Rect {
  const w = Math.min(width, screen.width);
  const onScreen = (x: number) => Math.min(Math.max(x, screen.x), screen.x + screen.width - w);
  const x = onScreen(side.x < panelX ? side.x + side.width - w : side.x);
  if (!panel) return { ...side, x, width: w };
  const covered = (at: number) => Math.max(0, Math.min(at + w, panel.x + panel.width) - Math.max(at, panel.x));
  if (!covered(x)) return { ...side, x, width: w };
  const left = onScreen(panel.x - gap - w), right = onScreen(panel.x + panel.width + gap);
  const best = [x, left, right].reduce((a, b) => (covered(b) < covered(a) ? b : a));
  return { ...side, x: best, width: w };
}

/** Where a side window's top goes: level with the hovered row, but its bottom never under the panel's bottom nor its
 * top above the panel's top (owner, 2026-11-26); taller than the panel, from the panel's top. Kept on screen. */
export function sideTop(rowTop: number, height: number, panel: { y: number; height: number }, screen: { y: number; height: number }): number {
  const y = height <= panel.height ? Math.min(Math.max(rowTop, panel.y), panel.y + panel.height - height) : panel.y;
  return Math.max(screen.y, Math.min(y, screen.y + screen.height - height));
}

/** A side window's height in physical pixels, for a sheet `cssHeight` tall: never taller than the screen, the sheet
 * scrolls inside instead (a long « Comment y aller » went off the bottom). */
export function sideHeight(cssHeight: number, scale: number, screenHeight: number): number {
  return Math.min(Math.ceil(cssHeight * scale), screenHeight); // never a fraction short: it would scroll
}
