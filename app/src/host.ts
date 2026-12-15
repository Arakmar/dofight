/** What this build of Dofight can do, in one place: the installed app can do everything; the web page (the same
 * app in a browser tab, `vite.web.config.ts`) reads no screen, has no windows of its own, does not update itself,
 * sends no reports, has no global shortcut, and fetches its data from the site.
 *
 * The app asks these flags, never « am I on the web »: a behaviour that differs says which ability it needs. In
 * the installed app every flag is a constant `true`, so the bundler drops the web's branches. */
export interface Host {
  /** Reads the game's screen (the zone header, the icon bar, the Songes groups). */
  reads: boolean;
  /** Has windows of its own: moved, resized, kept above the game, watched for the pointer. */
  windows: boolean;
  /** Updates itself (the updater, the portable copy's own update). */
  updates: boolean;
  /** Sends a suggestion with its diagnostic log through the relay. */
  reports: boolean;
  /** A global shortcut, heard even while the game has the focus. */
  shortcuts: boolean;
  /** Its data comes with it, on this computer, and the page has no address. Without it (a page of the site): the data
   * comes over the network and may fail, the page is opened by links (a place, a language) and its address follows
   * the place shown, and a first visit takes the browser's language. */
  bundled: boolean;
}

/** The flags of the installed app (`web` false) or of the web page. `shots`: the web page made for the
 * presentation's pictures (`shotsAsked`), which shows what the installed app does with the screen it reads (the zone
 * line, Songes, « Lecture de l'écran ») and its window's buttons, fed by the pictures' script (e2e/shots.spec.ts)
 * instead of a screen; nothing else changes. Ignored in the installed app. */
export function hostFor(web: boolean, shots = false): Host {
  if (web && shots) return { reads: true, windows: true, updates: false, reports: false, shortcuts: false, bundled: false };
  const able = !web;
  return { reads: able, windows: able, updates: able, reports: able, shortcuts: able, bundled: able };
}

/** True in the web build only (`vite.web.config.ts` sets VITE_WEB); never in the installed app. */
export const WEB = import.meta.env.VITE_WEB === "1";

/** The pictures' page (« ?shots=1 »): in the web build only; nothing links to it. */
export function shotsAsked(web: boolean, search: string): boolean {
  return web && new URLSearchParams(search).get("shots") === "1";
}

/** This page is the pictures' page (always false in the installed app, which never reads its address for it). */
export const SHOTS = WEB && shotsAsked(WEB, location.search);

export const host: Host = hostFor(WEB, SHOTS);

/** The pictures' page keeps its storage in memory, filled from its address (« &store= », a JSON object of keys and
 * values: the settings the picture is taken with), so a picture never changes what a visitor has saved. */
export function shotStorage(search: string): Storage {
  const items = new Map<string, string>();
  try {
    const given = JSON.parse(new URLSearchParams(search).get("store") ?? "{}") as Record<string, unknown>;
    for (const [k, v] of Object.entries(given)) items.set(k, typeof v === "string" ? v : JSON.stringify(v));
  } catch {
    /* nothing given, or not JSON: an empty storage */
  }
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => void items.delete(k),
    setItem: (k, v) => void items.set(k, String(v)),
  };
}

/** Where this page keeps what it remembers: the browser's storage, or the pictures' page's own (`shotStorage`). */
export const storage: Storage = SHOTS ? shotStorage(location.search) : localStorage;

export type Ability = keyof Host;

/** Hides what this build cannot do, from the page's own marks (index.html): `data-host="reads"` is shown only where
 * the screen is read, `data-host-lacks="reads"` only where it is not (hidden in the page until then). A hidden one
 * gets `data-host-off`, which the style sheet hides whatever later code does with its `hidden` (a zone line or a
 * scan row shown by the app's own logic stays hidden). Returns what was hidden, for the tests.
 *
 * In the installed app every flag is true: nothing is hidden, and the `data-host-lacks` ones keep their `hidden`. */
export function applyHost(root: ParentNode, h: Host): HTMLElement[] {
  const off: HTMLElement[] = [];
  root.querySelectorAll<HTMLElement>("[data-host]").forEach((el) => {
    const need = el.dataset.host as Ability;
    if (!(need in h)) throw new Error(`data-host="${need}": no such ability (host.ts)`);
    if (h[need]) return;
    el.dataset.hostOff = "";
    el.hidden = true;
    off.push(el);
  });
  root.querySelectorAll<HTMLElement>("[data-host-lacks]").forEach((el) => {
    const lack = el.dataset.hostLacks as Ability;
    if (!(lack in h)) throw new Error(`data-host-lacks="${lack}": no such ability (host.ts)`);
    if (!h[lack]) el.hidden = false;
  });
  return off;
}
