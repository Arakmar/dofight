/** The browser's Back button on the web page: it closes what the visitor opened, the last first (a sheet, the « App »
 * tab of a narrow screen, then the place shown), before it leaves the page (plan 3.3: a phone's back gesture must not
 * leave the page by surprise).
 *
 * Each layer opened gets one entry of the page's history; Back pops it and the page closes that layer. A layer closed
 * by the page itself (its ✕, a tap elsewhere) takes its entry back with `history.back()`, so the next Back closes
 * the next layer and not nothing. The entries carry their depth, so a Forward (there is nothing to open again) is
 * undone. */

export type Layer = "place" | "tab" | `sheet:${string}`;

/** The part of `History` this uses (a test gives its own). */
export interface Hist {
  readonly state: unknown;
  pushState(data: unknown, unused: string, url?: string | null): void;
  replaceState(data: unknown, unused: string, url?: string | null): void;
  go(delta: number): void;
}

const KEY = "dofightDepth";
const depthOf = (state: unknown) => {
  const d = (state as Record<string, unknown> | null)?.[KEY];
  return typeof d === "number" ? d : 0;
};

export class BackStack {
  private readonly open: Layer[] = [];
  /** Moves the page asked for itself and whose popstate has not come yet. */
  private pending = 0;

  /** `close`: closes a layer Back popped (the page's own way, as if the visitor had closed it). */
  constructor(
    private readonly hist: Hist,
    private readonly close: (layer: Layer) => void,
  ) {
    // the entry the page starts on is the bottom one (a reload keeps its depth: start again from it)
    hist.replaceState({ ...(hist.state as object | null), [KEY]: 0 }, "");
  }

  /** The layers open, the last opened last (tests). */
  layers(): Layer[] {
    return [...this.open];
  }

  isOpen(layer: Layer): boolean {
    return this.open.includes(layer);
  }

  /** A layer opened: one entry for it. `url`: the entry's address (the place's), else the page's as it is. */
  opened(layer: Layer, url?: string): void {
    if (this.open.includes(layer)) return;
    this.open.push(layer);
    this.hist.pushState({ [KEY]: this.open.length }, "", url);
  }

  /** A layer the page closed itself: its entry goes. */
  closed(layer: Layer): void {
    const i = this.open.indexOf(layer);
    if (i < 0) return;
    this.open.splice(i, 1);
    // the entries are alike but for their address, which the page writes again after the move (popped)
    this.pending++;
    this.hist.go(-1);
  }

  /** The page's history moved (popstate). Back: the layers above the entry reached are closed, the last first.
   * Forward: there is nothing to open again, so the page goes back to where it was. A move the page asked for
   * itself (closed) lands where the layers already are. */
  popped(state: unknown): void {
    const depth = depthOf(state);
    if (this.pending > 0) this.pending--;
    if (depth < this.open.length) {
      while (this.open.length > depth) this.close(this.open.pop()!);
    } else if (depth > this.open.length && this.pending === 0) {
      this.pending++;
      this.hist.go(this.open.length - depth);
    }
  }
}
