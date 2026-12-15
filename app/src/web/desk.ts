/** The desk: the web page around the panel, standing for the screen and the windows the installed app has.
 *
 * In the installed app the panel, the settings' example (« preview ») and the sheets (« peek », « peek-1 »…) are
 * separate windows that talk through Tauri's events and are placed by the panel on the monitor. In a browser they
 * are same-origin iframes of one page, and this object is what the Tauri shim (`web/tauri/`) talks to in their
 * place: an event bus every frame shares, and the frames' places and sizes, in the page's CSS pixels (the
 * viewport is the monitor, its scale 1). The app's own placing code runs unchanged against it.
 *
 * One desk per page, on the top window (`installDesk`); each frame reaches it through `window.parent` (frame.ts). */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Hands an event's payload, as JSON, to a listener in its own frame. */
type Deliver = (json: string | undefined) => void;

/** Tauri's events between the windows: `emit` reaches every listener of every frame, the emitter's own included.
 * Payloads cross as JSON, as they cross Tauri's IPC: a frame never holds an object of another frame. */
export class Bus {
  private next = 1;
  private readonly all = new Map<number, { event: string; label: string; deliver: Deliver }>();

  listen(event: string, label: string, deliver: Deliver): number {
    const id = this.next++;
    this.all.set(id, { event, label, deliver });
    return id;
  }

  unlisten(id: number): void {
    this.all.delete(id);
  }

  emit(event: string, json?: string): void {
    for (const [id, l] of [...this.all]) {
      if (l.event !== event) continue;
      try {
        l.deliver(json);
      } catch {
        this.all.delete(id); // a frame that went away (its functions no longer run)
      }
    }
  }

  /** Forgets every listener of a frame (closed, or reloaded). */
  drop(label: string): void {
    for (const [id, l] of [...this.all]) if (l.label === label) this.all.delete(id);
  }

  /** The events a frame listens to (tests). */
  events(label: string): string[] {
    return [...this.all.values()].filter((l) => l.label === label).map((l) => l.event);
  }
}

interface Frame {
  label: string;
  box: HTMLElement;
  rect: Rect;
  shown: boolean;
  /** A pinned sheet (clicked, or dragged away), not a hover card. */
  pinned: boolean;
}

/** The pages the desk opens for a sheet and for the settings' example (under the build's base path). */
export interface DeskPages {
  peek: string;
  preview: string;
}

/** The smallest a detached sheet is made by its edges (lib.rs DETACHED_MIN). */
const DETACHED_MIN = { width: 200, height: 64 };

/** How the page is laid out, asked each time it matters. `narrow`: a phone's width (web.html, under 700 px), where
 * the panel takes the whole width and a sheet is a layer over it. `noHover`: a touch screen, where nothing is
 * hovered: the hover card stays hidden (a tap pins a sheet as a click does). */
export interface DeskLayout {
  narrow(): boolean;
  noHover(): boolean;
}

/** The page's own media queries (web.html uses the same 700 px). */
export const pageLayout = (win: Window): DeskLayout => {
  const q = (query: string) => !!win.matchMedia?.(query).matches;
  return { narrow: () => q("(max-width: 700px)"), noHover: () => q("(max-width: 700px)") || q("(hover: none)") };
};

/** A sheet as a layer over the panel on a narrow screen: this far from the panel's sides and bottom, and at least
 * NARROW_TOP of the panel left above it (the layer under it, a tap there closes the sheet). */
export const NARROW_MARGIN = 6;
export const NARROW_TOP = 56;

/** A sheet's window (« peek », « peek-1 »…), not the settings' example. */
export const isSheet = (label: string) => label === "peek" || label.startsWith("peek-");

export class Desk {
  readonly bus = new Bus();
  private readonly frames = new Map<string, Frame>();
  private readonly resized = new Map<string, Set<(width: number, height: number) => void>>();
  private panelEl: HTMLElement | null = null;
  private pointerAt = { x: -1, y: -1 };
  private screenAt = { x: 0, y: 0 };
  private drag: { label: string; x: number; y: number; from: Rect } | null = null;
  private top = 10;
  private readonly observer: ResizeObserver | null;
  private wasNarrow: boolean;
  private readonly sheetsChanged = new Set<(shown: string[]) => void>();
  /** What a screen reader calls a window's frame (the page sets it in its language: retitle). */
  titleOf: (label: string) => string = () => "Dofight";

  /** `layer`: where the frames go (none: this page alone, no sheets). */
  constructor(
    private readonly win: Window,
    private readonly layer: HTMLElement | null = null,
    private readonly pages: DeskPages = { peek: "peek.html", preview: "preview.html" },
    readonly layout: DeskLayout = pageLayout(win),
  ) {
    this.wasNarrow = layout.narrow();
    win.addEventListener("resize", () => {
      const r = this.rect("panel");
      this.fireResized("panel", r.width, r.height);
      this.relayout();
    });
    // a sheet resized by the player (its box's edge): its page is told, as Tauri tells a window
    const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
    this.observer = RO
      ? new RO((entries) => {
          for (const entry of entries) {
            const label = (entry.target as HTMLElement).dataset.label ?? "";
            const frame = this.frames.get(label);
            if (!frame) continue;
            const width = Math.round((entry.target as HTMLElement).offsetWidth);
            const height = Math.round((entry.target as HTMLElement).offsetHeight);
            if (width === frame.rect.width && height === frame.rect.height) continue;
            frame.rect = { ...frame.rect, width, height };
            this.fireResized(label, width, height);
          }
        })
      : null;
  }

  /** The panel's frame: shown at all times, where the page put it (the app does not move or size it). */
  setPanel(el: HTMLElement): void {
    this.panelEl = el;
  }

  /** A window the app has from the start, hidden until shown (« preview », « peek »). `later`: its page loads at
   * startFrames, not now (on a slow network the panel and its data come first: stage 3 measured 0.6 s of a phone's
   * first list on slow 4G spent on the two hidden pages). */
  addWindow(label: string, src: string, size: { width: number; height: number }, later = false): void {
    if (!this.layer) throw new Error("no desk to open a window on");
    const doc = this.layer.ownerDocument;
    const box = doc.createElement("div");
    box.className = "desk-window";
    box.dataset.label = label;
    const frame = doc.createElement("iframe");
    frame.name = label; // the frame's label (frame.ts frameLabel)
    frame.title = this.titleOf(label);
    if (later) frame.dataset.src = src;
    else frame.src = src;
    box.append(frame);
    this.layer.append(box);
    const f: Frame = { label, box, rect: { x: 0, y: 0, ...size }, shown: false, pinned: false };
    this.frames.set(label, f);
    if (this.layered(label)) f.rect = this.layerRect(size.height);
    this.apply(f);
    this.observer?.observe(box);
  }

  /** Loads the pages of the windows added `later`. */
  startFrames(): void {
    for (const f of this.frames.values()) {
      const frame = f.box.querySelector("iframe");
      if (!frame?.dataset.src) continue;
      frame.src = frame.dataset.src;
      delete frame.dataset.src;
    }
  }

  exists(label: string): boolean {
    return label === "panel" || this.frames.has(label);
  }

  /** A window's inside, in the page's CSS pixels. The panel: its frame, or the whole page when it is alone. */
  rect(label: string): Rect {
    if (label === "panel") {
      if (!this.panelEl) return { x: 0, y: 0, width: this.win.innerWidth, height: this.win.innerHeight };
      const r = this.panelEl.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
    }
    const f = this.frames.get(label);
    return f ? { ...f.rect } : { x: 0, y: 0, width: 0, height: 0 };
  }

  visible(label: string): boolean {
    return label === "panel" || !!this.frames.get(label)?.shown;
  }

  /** The page: the monitor every window is placed on. */
  viewport(): Rect {
    return { x: 0, y: 0, width: this.win.innerWidth, height: this.win.innerHeight };
  }

  /** A sheet's size. On a narrow screen the sheet is a layer over the panel: the panel's width, as tall as asked
   * up to what the panel leaves (it scrolls inside), against the panel's bottom. */
  setSize(label: string, width: number, height: number): void {
    const f = this.frames.get(label);
    if (!f) return; // the panel keeps the place the page gives it
    const next = this.layered(label) ? this.layerRect(height) : { ...f.rect, width: Math.round(width), height: Math.round(height) };
    if (next.width === f.rect.width && next.height === f.rect.height && next.x === f.rect.x && next.y === f.rect.y) return;
    const resized = next.width !== f.rect.width || next.height !== f.rect.height;
    f.rect = next;
    this.apply(f);
    if (resized) this.fireResized(label, next.width, next.height);
  }

  /** A window's place. A sheet on a narrow screen keeps the layer's (setSize). */
  setPosition(label: string, x: number, y: number): void {
    const f = this.frames.get(label);
    if (!f || this.layered(label)) return;
    f.rect = { ...f.rect, x: Math.round(x), y: Math.round(y) };
    this.apply(f);
  }

  /** Shows a window above the others. `resizable`: a pinned sheet, whose edge the player may pull (lib.rs side_show).
   * A hover card (a sheet shown not resizable) stays hidden where nothing is hovered, and the settings' example on
   * a narrow screen (it would cover the settings: there is no room beside the panel). */
  show(label: string, resizable?: boolean): void {
    const f = this.frames.get(label);
    if (!f) return;
    if (isSheet(label) && resizable === false && this.layout.noHover()) return;
    if (label === "preview" && this.layout.narrow()) return;
    f.shown = true;
    if (resizable !== undefined) f.pinned = resizable || f.box.classList.contains("detached");
    f.box.style.zIndex = String(++this.top);
    // a sheet over the panel of a narrow screen has no edge to pull
    const edge = !!resizable && !this.layered(label);
    if (resizable !== undefined && !f.box.classList.contains("detached")) f.box.classList.toggle("resizable", edge);
    this.apply(f);
    if (isSheet(label)) this.fireSheets();
  }

  hide(label: string): void {
    const f = this.frames.get(label);
    if (!f) return;
    const was = f.shown;
    f.shown = false;
    this.apply(f);
    if (was && isSheet(label)) this.fireSheets();
  }

  close(label: string): void {
    const f = this.frames.get(label);
    if (!f) return;
    this.observer?.unobserve(f.box);
    f.box.remove();
    this.frames.delete(label);
    this.resized.delete(label);
    this.bus.drop(label);
    if (f.shown && isSheet(label)) this.fireSheets();
  }

  /** The pinned sheets shown, the last shown last (not a hover card: it goes with the pointer). */
  shownSheets(): string[] {
    return [...this.frames.values()]
      .filter((f) => f.shown && f.pinned && isSheet(f.label))
      .sort((a, b) => Number(a.box.style.zIndex) - Number(b.box.style.zIndex))
      .map((f) => f.label);
  }

  /** Called with the sheets shown each time one is shown, hidden or closed (the page's layer under them, the Back
   * button). */
  onSheets(cb: (shown: string[]) => void): () => void {
    this.sheetsChanged.add(cb);
    return () => this.sheetsChanged.delete(cb);
  }

  /** The frames' titles again, in the page's language (titleOf). */
  retitle(): void {
    for (const f of this.frames.values()) {
      const frame = f.box.querySelector("iframe");
      if (frame) frame.title = this.titleOf(f.label);
    }
  }

  /** Asks the panel to close a sheet, as its ✕ does (main.ts listens to « peek:close »). */
  closeSheet(label: string): void {
    this.bus.emit("peek:close", JSON.stringify({ label }));
  }

  /** The page was resized. Between a wide and a narrow layout the sheets close (one beside the panel would land over
   * it, a layer would land beside it) and the settings' example hides; a narrow page resized (turned, its keyboard
   * opened) keeps its sheet as a layer, at the new width. */
  private relayout(): void {
    const narrow = this.layout.narrow();
    const crossed = narrow !== this.wasNarrow;
    this.wasNarrow = narrow;
    if (crossed) {
      for (const label of this.shownSheets()) this.closeSheet(label);
      if (narrow) this.hide("preview");
      return;
    }
    if (!narrow) return;
    for (const f of this.frames.values()) {
      if (!isSheet(f.label)) continue;
      // not told to the sheet's page: it would take the new size for the player's own and come off the panel
      f.rect = this.layerRect(f.rect.height);
      this.apply(f);
    }
  }

  /** A sheet is a layer over the panel (a narrow screen). */
  private layered(label: string): boolean {
    return isSheet(label) && this.layout.narrow();
  }

  private layerRect(height: number): Rect {
    const p = this.rect("panel");
    const width = Math.max(0, p.width - 2 * NARROW_MARGIN);
    const h = Math.max(0, Math.min(Math.round(height), p.height - NARROW_TOP - NARROW_MARGIN));
    return { x: p.x + NARROW_MARGIN, y: p.y + p.height - NARROW_MARGIN - h, width, height: h };
  }

  private fireSheets(): void {
    const shown = this.shownSheets();
    for (const cb of [...this.sheetsChanged]) cb(shown);
  }

  /** A new sheet window for the next sheets, a pinned one having been dragged away (lib.rs side_window). */
  makeSide(): string {
    let n = 1;
    while (this.frames.has(`peek-${n}`)) n++;
    const label = `peek-${n}`;
    this.addWindow(label, this.pages.peek, { width: 320, height: 200 });
    return label;
  }

  /** A sheet dragged away: the player's own from now on, resizable down to DETACHED_MIN (lib.rs side_detached). */
  detach(label: string): void {
    const f = this.frames.get(label);
    if (!f) return;
    f.box.classList.add("detached", "resizable");
    f.pinned = true;
    f.box.style.minWidth = `${DETACHED_MIN.width}px`;
    f.box.style.minHeight = `${DETACHED_MIN.height}px`;
  }

  /** A detached sheet folded to its bar or unfolded: `height` in CSS pixels (lib.rs side_fold). */
  fold(label: string, folded: boolean, height: number): void {
    const f = this.frames.get(label);
    if (!f) return;
    f.box.style.minHeight = `${folded ? height : DETACHED_MIN.height}px`;
    f.box.style.maxHeight = folded ? `${height}px` : "";
    this.setSize(label, f.rect.width, height);
  }

  onResized(label: string, cb: (width: number, height: number) => void): () => void {
    const set = this.resized.get(label) ?? new Set();
    this.resized.set(label, set);
    set.add(cb);
    return () => set.delete(cb);
  }

  /** The pointer, from any frame or the page itself: `x`, `y` in the page, `screenX`, `screenY` as the browser
   * gives them (they do not move with a frame, so a dragged sheet follows them). */
  pointerMoved(x: number, y: number, screenX: number, screenY: number, buttons: number): void {
    this.pointerAt = { x, y };
    this.screenAt = { x: screenX, y: screenY };
    const d = this.drag;
    if (!d) return;
    if (!(buttons & 1)) return void (this.drag = null);
    this.setPosition(d.label, d.from.x + screenX - d.x, d.from.y + screenY - d.y);
  }

  pointerReleased(): void {
    this.drag = null;
  }

  pointer(): { x: number; y: number } {
    return { ...this.pointerAt };
  }

  /** The window follows the pointer until the button is released (Tauri's startDragging). The panel stays put, and
   * so does a sheet over the panel of a narrow screen. */
  startDragging(label: string): void {
    const f = this.frames.get(label);
    if (!f || this.layered(label)) return;
    this.drag = { label, x: this.screenAt.x, y: this.screenAt.y, from: { ...f.rect } };
  }

  private fireResized(label: string, width: number, height: number): void {
    for (const cb of [...(this.resized.get(label) ?? [])]) cb(width, height);
  }

  private apply(f: Frame): void {
    const s = f.box.style;
    s.left = `${f.rect.x}px`;
    s.top = `${f.rect.y}px`;
    s.width = `${f.rect.width}px`;
    s.height = `${f.rect.height}px`;
    // hidden, not removed from the layout: a sheet measures itself while still hidden (peekPage.ts)
    s.visibility = f.shown ? "visible" : "hidden";
  }
}

const KEY = "__dofightDesk";
type WithDesk = Window & { [KEY]?: Desk };

/** Puts the desk on this page's window, where its frames find it. */
export function installDesk(win: Window, desk: Desk): Desk {
  (win as WithDesk)[KEY] = desk;
  return desk;
}

/** The desk of the page this window is in: its parent's (a frame of the desk), else its own; a page opened alone
 * gets a desk of its own with no frames (the panel works, sheets have nowhere to go). */
export function findDesk(win: Window): Desk {
  try {
    const parent = win.parent !== win ? (win.parent as WithDesk)[KEY] : undefined;
    if (parent) return parent;
  } catch {
    /* another origin: never the desk */
  }
  return (win as WithDesk)[KEY] ?? installDesk(win, new Desk(win));
}
