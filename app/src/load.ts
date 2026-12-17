import type { Access } from "./access";
import { areasOf, emptyPlacesOf, placesOf, type Travel } from "./travel";
import type { Aberration, Achievement, Characteristics, Combat, Dungeon, Element, Grade, Mechanic, Monster, MonsterSummary, RoomSummary, Scale, Snapshot, Spell, Vocabulary } from "./types";
import { dataUrl } from "./dataUrl";
import { WEB } from "./host";

export type FetchJson = (path: string) => Promise<unknown>;

/** data/snapshot/grades.json, by monster id (private/tools/client_snapshot.py split_grades): « g » its grades,
 * « a » its Aventure grades, each [level, hp, init, ap, mp, res n e f w a, combat…]; « s » its scaling, [level, hp,
 * initBonus, ap, mp, res n e f w a, ratios hp str int cha agi wis power, combat…]. A grade or the scaling ends with
 * one more array when any of its other characteristics is not 0: [id, value, id, value, …]. */
type Packed = (number | number[])[];
interface PackedGrades {
  g?: Packed[];
  a?: Packed[];
  s?: Packed;
  /** The spells of each grade, aligned with « g », when one differs from the monster's own. */
  p?: number[][];
  /** The reference grade's spells, when they differ from the monster's own (the Songes start from it). */
  r?: number[];
}

const ELEMENT_ORDER: Element[] = ["n", "e", "f", "w", "a"];
const res = (v: number[]) => Object.fromEntries(ELEMENT_ORDER.map((k, i) => [k, v[i]])) as Record<Element, number>;
/** [str, int, cha, agi, power, fixed, heal, crit, flat n e f w a], after the resistances (an older file has none). */
const combat = (v: number[]): Combat | undefined =>
  v.length < 13 ? undefined : { str: v[0], int: v[1], cha: v[2], agi: v[3], power: v[4], fixed: v[5], heal: v[6], crit: v[7], flat: res(v.slice(8, 13)) };
/** A packed row's numbers, and its other characteristics from the trailing [id, value, …] array (none when absent). */
function split(row: Packed): [number[], Record<number, number> | undefined] {
  const last = row[row.length - 1];
  if (!Array.isArray(last)) return [row as number[], undefined];
  const more: Record<number, number> = {};
  for (let i = 0; i + 1 < last.length; i += 2) more[last[i]] = last[i + 1];
  return [row.slice(0, -1) as number[], more];
}
const grade = (row: Packed): Grade => {
  const [[level, hp, init, ap, mp, ...r], more] = split(row);
  const c = combat(r.slice(5));
  return { level, hp, init, ap, mp, res: res(r), ...(c ? { combat: c } : {}), ...(more ? { more } : {}) };
};

export function unpackGrades(m: Monster, p: PackedGrades | undefined): void {
  if (!p) return;
  if (p.g) m.grades = p.g.map((g, i) => (p.p?.[i] ? { ...grade(g), spellIds: p.p[i] } : grade(g)));
  if (p.a && m.adventure) m.adventure.grades = p.a.map(grade);
  if (p.s) {
    const [[level, hp, initBonus, ap, mp, ...rest], more] = split(p.s);
    const [hpR, str, int, cha, agi, wis, power] = rest.slice(5);
    const c = combat(rest.slice(12));
    m.scale = {
      level, hp, initBonus, ap, mp, res: res(rest.slice(0, 5)), ratios: { hp: hpR, str, int, cha, agi, wis, power },
      ...(c ? { combat: c } : {}), ...(p.r ? { spellIds: p.r } : {}), ...(more ? { more } : {}),
    } satisfies Scale;
  }
}

/** Reads data/ (served as the app's static files) into a Snapshot. Missing summaries or icon index are fine.
 * `spells: false` leaves the spells out (an empty map, filled later from `loadSpells`): the web page draws its first
 * list without waiting for them (9 MB, the heaviest file by far). The installed app reads them with the rest. */
export async function loadSnapshot(fetchJson: FetchJson, opts: { spells?: boolean } = {}): Promise<Snapshot> {
  const optional = (path: string) => fetchJson(path).catch(() => null);
  const [dungeons, monsters, spells, summaries, vocabulary, icons, perMonster, zones, travel, mechanics, access, achievements, bossAchievements, songes] = await Promise.all([
    fetchJson("snapshot/dungeons.json") as Promise<Dungeon[]>,
    fetchJson("snapshot/monsters.json") as Promise<Monster[]>,
    opts.spells === false ? Promise.resolve([] as Spell[]) : (fetchJson("snapshot/spells.json") as Promise<Spell[]>),
    optional("summaries/index.json") as Promise<Record<string, RoomSummary> | null>,
    optional("summaries/vocabulary.json") as Promise<Vocabulary | null>,
    optional("icons/index.json") as Promise<string[] | null>,
    optional("summaries/monsters.json") as Promise<Record<string, MonsterSummary> | null>,
    optional("summaries/zones.json") as Promise<Record<string, RoomSummary> | null>,
    optional("travel.json") as Promise<Travel | null>,
    optional("summaries/mechanics.json") as Promise<Record<string, Mechanic> | null>,
    optional("access.json") as Promise<Access | null>,
    optional("snapshot/achievements.json") as Promise<Record<string, Achievement[]> | null>,
    optional("snapshot/boss-achievements.json") as Promise<Record<string, Achievement[]> | null>,
    optional("snapshot/songes.json") as Promise<Aberration[] | null>,
  ]);
  const [grades, characteristics] = await Promise.all([
    optional("snapshot/grades.json") as Promise<Record<string, PackedGrades> | null>,
    optional("snapshot/characteristics.json") as Promise<Characteristics | null>,
  ]);
  if (grades) for (const m of monsters) unpackGrades(m, grades[m.id]);
  return {
    dungeons: new Map(dungeons.map((d) => [d.id, d])),
    monsters: new Map(monsters.map((m) => [m.id, m])),
    spells: new Map(spells.map((s) => [s.id, s])),
    summaries: new Map(Object.entries(summaries ?? {}).map(([id, r]) => [Number(id), r])),
    vocabulary: vocabulary ?? { tags: {} },
    icons: new Set(icons ?? []),
    zoneSummaries: new Map(Object.entries(zones ?? {})),
    mechanics: new Map(Object.entries(mechanics ?? {})),
    achievements: new Map(Object.entries(achievements ?? {}).map(([id, list]) => [Number(id), list])),
    bossAchievements: new Map(Object.entries(bossAchievements ?? {}).map(([id, list]) => [Number(id), list])),
    songes: new Map((songes ?? []).map((a) => [a.id, a])),
    monsterSummaries: new Map(Object.entries(perMonster ?? {}).map(([id, m]) => [Number(id), m])),
    ...(access ? { access } : {}),
    ...(characteristics ? { characteristics } : {}),
    ...(travel ? { travel, places: placesOf(travel), areas: areasOf(travel), emptyAt: emptyPlacesOf(travel) } : {}),
  };
}

/** The spells `loadSnapshot` left out (`spells: false`), in French or in English (the English view's own). */
export async function loadSpells(fetchJson: FetchJson, lang: "fr" | "en" = "fr"): Promise<Map<number, Spell>> {
  const spells = (await fetchJson(lang === "en" ? "snapshot/en/spells.json" : "snapshot/spells.json")) as Spell[];
  return new Map(spells.map((s) => [s.id, s]));
}

/** The data's version in the web page's requests (« ?v=1.25.0 »): a browser's cache never mixes one release's code
 * with the last one's data. The installed app reads its own files: no version. */
const VERSION = WEB ? `?v=${import.meta.env.VITE_DOFIGHT_VERSION ?? "0"}` : "";

export const fetchFromApp: FetchJson = async (path) => {
  const resp = await fetch(dataUrl(path) + VERSION);
  if (!resp.ok) throw new Error(`${path}: ${resp.status}`);
  return resp.json();
};
