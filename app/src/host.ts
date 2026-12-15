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

/** The flags of the installed app (`web` false) or of the web page. */
export function hostFor(web: boolean): Host {
  const able = !web;
  return { reads: able, windows: able, updates: able, reports: able, shortcuts: able, bundled: able };
}

/** True in the web build only (`vite.web.config.ts` sets VITE_WEB); never in the installed app. */
export const WEB = import.meta.env.VITE_WEB === "1";

export const host: Host = hostFor(WEB);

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
