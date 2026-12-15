/** What this build of Dofight can do, in one place: the installed app can do everything; the web page (the same
 * app in a browser tab, `vite.web.config.ts`) reads no screen, has no windows of its own, does not update itself,
 * sends no reports and has no global shortcut.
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
}

/** The flags of the installed app (`web` false) or of the web page. */
export function hostFor(web: boolean): Host {
  const able = !web;
  return { reads: able, windows: able, updates: able, reports: able, shortcuts: able };
}

/** True in the web build only (`vite.web.config.ts` sets VITE_WEB); never in the installed app. */
export const WEB = import.meta.env.VITE_WEB === "1";

export const host: Host = hostFor(WEB);
