import { pointerInPage } from "./screenUnits";

// Where the pointer is, asked rather than waited for. macOS only sends what the pointer does to the key window of the
// active application: while the player is in Dofus, a page is told nothing at all. The panel (owner, 2026-11-20) and
// a monster's card in its own window (F7, owner's Mac 2026-12-16) ask for the pointer themselves.
//
// Kept light (owner, 2026-12-16): one call a look, the pointer's position. The window's place, size and scale and
// the main display's scale are kept between looks, asked again when the window says it moved, was resized or changed
// screen, and every few seconds in case a change went unsaid. A pointer that has not moved since the last look, in a
// window that has not moved, is not looked at again.

/** What the watch needs of a window (Tauri's Window, or the web shim's). */
export interface WatchedWindow {
  innerPosition(): Promise<{ x: number; y: number }>;
  innerSize(): Promise<{ width: number; height: number }>;
  scaleFactor(): Promise<number>;
  onMoved(handler: () => void): Promise<unknown>;
  onResized(handler: () => void): Promise<unknown>;
  onScaleChanged?(handler: () => void): Promise<unknown>;
}

export interface PointerSource {
  cursorPosition(): Promise<{ x: number; y: number }>;
  primaryMonitor(): Promise<{ scaleFactor: number } | null>;
}

export const POINTER_WATCH = 120; // ms between two looks

/** A Mac: the only system where a window without the focus is told nothing of the pointer. Elsewhere the real events
 * come, and a watch beside them only costs calls (and answers for a window another one covers: Fable, 2026-12-16). */
export const onMac = (agent = typeof navigator === "undefined" ? "" : navigator.userAgent): boolean => /Macintosh|Mac OS X/.test(agent);
/** The window's geometry is asked again at least this often, whatever it said. */
export const GEOMETRY_REFRESH = 3000;

/** Every `every` ms while `active()` holds: `seen` gets the pointer in the page's CSS pixels, or null when it is
 * outside the window; nothing when neither the pointer nor the window changed since the last look. Returns `again`,
 * for the page drawn anew under a still pointer (the next look tells it), and `stop`. */
export function watchPointer(
  win: WatchedWindow,
  source: PointerSource,
  active: () => boolean,
  seen: (at: { x: number; y: number } | null) => void,
  every = POINTER_WATCH,
): { again: () => void; stop: () => void } {
  type Geometry = { origin: { x: number; y: number }; size: { width: number; height: number }; scale: number; main: number };
  let geometry: Geometry | null = null;
  let asked = 0; // when the geometry was last asked (Date.now)
  let last = "";
  let busy = false;
  const stale = () => {
    geometry = null;
  };
  void win.onMoved(stale);
  void win.onResized(stale);
  void win.onScaleChanged?.(stale);
  const look = async () => {
    if (busy) return;
    if (!active()) {
      last = ""; // once it is on again, the pointer is looked at even where it stayed
      return;
    }
    busy = true;
    try {
      if (!geometry || Date.now() - asked > GEOMETRY_REFRESH) {
        const [origin, size, scale, main] = await Promise.all([win.innerPosition(), win.innerSize(), win.scaleFactor(), source.primaryMonitor()]);
        geometry = { origin, size, scale, main: main?.scaleFactor ?? scale };
        asked = Date.now();
        last = ""; // the window may have moved under a still pointer
      }
      const g = geometry;
      const pointer = await source.cursorPosition();
      const key = `${pointer.x},${pointer.y}`;
      if (key === last) return;
      last = key;
      // the pointer is measured at the main display's scale, the window at its own screen's (screenUnits.ts)
      seen(pointerInPage(pointer, g.main, g.origin, g.size, g.scale));
    } catch {
      /* the window is going away */
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void look(), every);
  return { again: () => (last = ""), stop: () => clearInterval(timer) };
}

/** What CSS :hover cannot show in a window without the focus (macOS gives it no pointer at all): `cls` moves from the
 * element marked so far to `next` (null: to none). The panel marks the card header under the pointer, so its button
 * to open the card in its own window shows (owner's Mac, 2026-12-16). Returns the element now marked. */
export function markHovered(marked: Element | null, next: Element | null, cls = "hovered"): Element | null {
  if (marked === next) return marked;
  marked?.classList.remove(cls);
  next?.classList.add(cls);
  return next;
}
