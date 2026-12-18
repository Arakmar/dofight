/** The web page as a page of the site (host.ts `bundled` false): the language of a first visit, the links that
 * open a place (« /app/?d=1 »), the address that follows the place shown, and the place kept for the next visit.
 * The installed app has no address; it uses only `placeOfRoom` and `shareLink`: its « Partager » button copies a
 * link to the web version showing the same list (F20, owner, 2026-12-17). */
import type { Lang } from "./i18n";
import type { Room } from "./room";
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

/** The site's address, where a shared link leads. */
export const SITE_ADDRESS = "https://dofight.github.io";

/** A place as a link's parameters: a dungeon by its id (« d »), a monster by its id (« m »), a sub-area by its French
 * name (« z »: the game data gives sub-areas no id), a group of Songe mode (« g », `groupParam`). */
export type Place = { d: number } | { m: number } | { z: string } | { g: string };

/** The hovered groups of Songe mode as a link holds them: in a Songe or not (the cards' levels are then a Songe's or a
 * grade's, levels.ts `readLevel`), the title's level (null: none read, or `many` groups), and each monster with how
 * many the groups hold and the level read for it. */
export interface GroupLink {
  dreaming: boolean;
  level: number | null;
  many: boolean;
  monsters: { id: number; count: number; level: number | null }[];
}

/** « d180_4291x2l180_4290x1 »: « d » in a Songe, then « m » for several groups or the title's level; then each
 * monster, « id x count » and « l level » when one was read. Letters, digits and « _ » only: nothing to escape. */
export function groupParam(g: GroupLink): string {
  const head = `${g.dreaming ? "d" : ""}${g.many ? "m" : g.level ?? ""}`;
  return [head, ...g.monsters.map((m) => `${m.id}x${m.count}${m.level !== null ? `l${m.level}` : ""}`)].join("_");
}

/** The group a link's « g » holds; null when it is mistyped (no monster, a count of 0, a monster twice). */
export function groupOfParam(value: string): GroupLink | null {
  const [head, ...rest] = value.split("_");
  const h = /^(d?)(m|\d*)$/.exec(head ?? "");
  if (!h || !rest.length) return null;
  const monsters: GroupLink["monsters"] = [];
  for (const part of rest) {
    const m = /^(\d+)x([1-9]\d*)(?:l(\d+))?$/.exec(part);
    if (!m || monsters.some((x) => x.id === Number(m[1]))) return null;
    monsters.push({ id: Number(m[1]), count: Number(m[2]), level: m[3] !== undefined ? Number(m[3]) : null });
  }
  return { dreaming: h[1] === "d", level: h[2] && h[2] !== "m" ? Number(h[2]) : null, many: h[2] === "m", monsters };
}

/** The group with the level each card shows now: a level the player set on a card (its chips, its Songes field)
 * replaces the one read on the tooltip (`levelOf`: undefined keeps it). Shared as it is shown (Fable, F20). */
export function withLevels(g: GroupLink, levelOf: (id: number) => number | null | undefined): GroupLink {
  return { ...g, monsters: g.monsters.map((m) => ({ ...m, level: levelOf(m.id) !== undefined ? levelOf(m.id)! : m.level })) };
}

/** The place of what the list shows, for « Partager »: the hovered group, the monster searched for (its card first),
 * the dungeon, the sub-area by its French name (the room's title); null for a village with no monsters, which a link
 * would open as an unknown place. */
export function placeOfRoom(room: Room): Place | null {
  if (room.group) return { g: groupParam(room.group) };
  if (room.pinned !== undefined) return { m: room.pinned };
  if (room.placeless) return room.monsters[0] ? { m: room.monsters[0].id } : null;
  if (room.dungeon) return { d: room.dungeon.id };
  if (room.empty || !room.title) return null;
  return { z: room.title };
}

/** The address of a place's preview page (web/sharePages.ts: a dungeon, a boss), whose HTML gives Discord the place's
 * name; it sends a visitor on to the web version. Null for a place with none (a sub-area, a group). */
export function stubPath(place: Place, lang: Lang): string | null {
  const root = lang === "en" ? "/en" : "";
  if ("d" in place) return `${root}/d/${place.d}/`;
  if ("m" in place) return `${root}/m/${place.m}/`;
  return null;
}

/** The link « Partager » copies: the place's preview page when it has one (`preview`: a dungeon, a boss), else the web
 * version on that place; in English when the interface is. */
export function shareLink(place: Place, lang: Lang, preview = false): string {
  const stub = preview ? stubPath(place, lang) : null;
  return `${SITE_ADDRESS}${stub ?? addressOf({ pathname: "/app/", search: "", hash: "" }, place, lang)}`;
}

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
    // the Cratère Minus's four fights have negative ids (data/extra-dungeons.json): « ?d=-102 » (Fable, F20)
    return v !== null && /^-?\d+$/.test(v) ? Number(v) : v !== null ? NaN : null;
  };
  const d = id("d");
  if (d !== null) return { d };
  const m = id("m");
  if (m !== null) return { m };
  const z = p.get("z");
  if (z) return { z };
  const g = p.get("g");
  if (g) return { g };
  return null;
}

/** The search result a place stands for, or null when the data has no such place (an old or mistyped link). */
export function resultOfPlace(s: Snapshot, place: Place): Result | null {
  if ("d" in place) {
    const d = s.dungeons.get(place.d);
    return d ? { kind: "dungeon", label: d.name, info: "", dungeonId: d.id } : null;
  }
  if ("g" in place) return null; // a group is no search result: main.ts opens it (`groupOfParam`)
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
  for (const key of ["d", "m", "z", "g", "lang"]) p.delete(key);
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
    if (p && typeof p.g === "string" && p.g) return { g: p.g };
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
