/** The web page as a page of the site (host.ts `bundled` false): the language of a first visit, the links that
 * open a place (« /app/?d=1 »), the address that follows the place shown, and the place kept for the next visit.
 * The installed app has no address and none of this runs there. */
import type { Lang } from "./i18n";
import type { Result } from "./search";
import { KEY } from "./settings";
import type { Snapshot } from "./types";

/** The interface language a page of the site starts in: the player's own choice (saved settings), else the link's
 * (« ?lang=en »), else the browser's first French or English language, else French. */
export function startLang(saved: string | null, search: string, languages: readonly string[]): Lang {
  try {
    const lang = (JSON.parse(saved ?? "{}") as { lang?: unknown } | null)?.lang;
    if (lang === "fr" || lang === "en") return lang;
  } catch {
    /* unreadable settings: as if none */
  }
  const asked = new URLSearchParams(search).get("lang");
  if (asked === "fr" || asked === "en") return asked;
  for (const l of languages) {
    const base = l.toLowerCase().split("-")[0];
    if (base === "fr" || base === "en") return base;
  }
  return "fr";
}

/** `startLang` from this page's storage, address and browser. */
export const pageLang = (store: Pick<Storage, "getItem">, search: string, nav: { languages?: readonly string[]; language?: string }): Lang => {
  let saved: string | null = null;
  try {
    saved = store.getItem(KEY);
  } catch {
    /* no storage */
  }
  return startLang(saved, search, nav.languages?.length ? nav.languages : nav.language ? [nav.language] : []);
};

/** A place as a link's parameters: a dungeon by its id (« d »), a monster by its id (« m »), a sub-area by its French
 * name (« z »: the game data gives sub-areas no id). */
export type Place = { d: number } | { m: number } | { z: string };

/** The place a search result opens (its sub-area already French). */
export function placeOfResult(r: Result): Place | null {
  if (r.kind === "dungeon" && r.dungeonId !== undefined) return { d: r.dungeonId };
  if (r.kind === "subarea" && r.subarea) return { z: r.subarea };
  if (r.kind === "monster" && r.monsterId !== undefined) return { m: r.monsterId };
  return null;
}

/** The place a link names, read from its parameters; null when it names none. */
export function placeOfSearch(search: string): Place | null {
  const p = new URLSearchParams(search);
  const id = (key: string) => {
    const v = p.get(key);
    return v !== null && /^\d+$/.test(v) ? Number(v) : v !== null ? NaN : null;
  };
  const d = id("d");
  if (d !== null) return { d };
  const m = id("m");
  if (m !== null) return { m };
  const z = p.get("z");
  if (z) return { z };
  return null;
}

/** The search result a place stands for, or null when the data has no such place (an old or mistyped link). */
export function resultOfPlace(s: Snapshot, place: Place): Result | null {
  if ("d" in place) {
    const d = s.dungeons.get(place.d);
    return d ? { kind: "dungeon", label: d.name, info: "", dungeonId: d.id } : null;
  }
  if ("m" in place) {
    const m = s.monsters.get(place.m);
    return m ? { kind: "monster", label: m.name, info: "", monsterId: m.id } : null;
  }
  for (const m of s.monsters.values()) if (m.subareas.includes(place.z)) return { kind: "subarea", label: place.z, info: "", subarea: place.z };
  return null;
}

/** The address of the page showing `place` (the place's parameter, the English interface's « lang=en », the other
 * parameters and the anchor kept). */
export function addressOf(location: { pathname: string; search: string; hash: string }, place: Place | null, lang: Lang): string {
  const p = new URLSearchParams(location.search);
  for (const key of ["d", "m", "z", "lang"]) p.delete(key);
  if (place) for (const [k, v] of Object.entries(place)) p.set(k, String(v));
  if (lang === "en") p.set("lang", "en");
  const q = p.toString();
  return `${location.pathname}${q ? `?${q}` : ""}${location.hash}`;
}

/** The same address without its place (the page as a first visit sees it, in the same language). */
export function withoutPlace(address: string): string {
  const url = new URL(address, "http://page");
  return addressOf(url, null, url.searchParams.get("lang") === "en" ? "en" : "fr");
}

/** The last place shown, for the next visit. */
export const PLACE_KEY = "dofight.place";

export function keepPlace(store: Pick<Storage, "setItem" | "removeItem">, place: Place | null): void {
  try {
    if (place) store.setItem(PLACE_KEY, JSON.stringify(place));
    else store.removeItem(PLACE_KEY);
  } catch {
    /* no storage: the next visit starts empty */
  }
}

export function keptPlace(store: Pick<Storage, "getItem">): Place | null {
  try {
    const p = JSON.parse(store.getItem(PLACE_KEY) ?? "null") as Record<string, unknown> | null;
    if (p && typeof p.d === "number") return { d: p.d };
    if (p && typeof p.m === "number") return { m: p.m };
    if (p && typeof p.z === "string" && p.z) return { z: p.z };
  } catch {
    /* unreadable: none */
  }
  return null;
}

/** Whether the page puts the cursor in the search at its start: not on a phone's width or a touch screen, where the
 * focus opens the keyboard over the page (web.html's 700 px). `page`: the desk's window (the panel is its frame). */
export function focusAtStart(page: Window): boolean {
  try {
    const q = (query: string) => !!page.matchMedia?.(query).matches;
    return !q("(max-width: 700px)") && !q("(pointer: coarse)");
  } catch {
    return true; // a page of another origin around it: the panel's own choice
  }
}

/** Where a link to a part of the presentation goes, now that the presentation is at the site's root (owner,
 * 2026-12-15): `/app/#ankama` and `/app/#features` (the README's, the old site's and players' links, with or without
 * « ?lang=en ») to `/#…` or `/en/#…`; null for any other address. The page at /app/ runs it first, before anything of
 * its own loads (vite.web.config.ts writes it into the page as it is: it uses nothing from outside itself). */
export function presentationTarget(search: string, hash: string): string | null {
  let id = hash.replace(/^#/, "");
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  if (id !== "ankama" && id !== "features") return null;
  return (new URLSearchParams(search).get("lang") === "en" ? "/en/#" : "/#") + id;
}
