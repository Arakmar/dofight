import { describe, expect, it } from "vitest";
import { addressOf, groupOfParam, groupParam, withLevels, keepPlace, keptPlace, placeOfResult, placeOfRoom, placeOfSearch, resultOfPlace, shareLink, startLang } from "../src/site";
import type { Snapshot } from "../src/types";

describe("the language a page of the site starts in (site.ts)", () => {
  it("is the player's own choice first, then the link's, then the browser's, then French", () => {
    expect(startLang(JSON.stringify({ lang: "fr" }), "?lang=en", ["en-US"])).toBe("fr");
    expect(startLang(JSON.stringify({ theme: "default" }), "?lang=en", ["fr-FR"])).toBe("en");
    expect(startLang(null, "", ["de-DE", "en-GB", "fr"])).toBe("en");
    expect(startLang(null, "", ["FR-ca"])).toBe("fr");
    expect(startLang(null, "?lang=de", ["es"])).toBe("fr");
    expect(startLang("not json", "", [])).toBe("fr");
  });
});

describe("links to a place", () => {
  const snap = {
    dungeons: new Map([[1, { id: 1, name: "Cour du Bouftou Royal" }]]),
    monsters: new Map([[147, { id: 147, name: "Bouftou Royal", subareas: ["Prairies d'Astrub"] }]]),
  } as unknown as Snapshot;

  it("reads a dungeon, a monster or a sub-area from the address", () => {
    expect(placeOfSearch("?d=1")).toEqual({ d: 1 });
    expect(placeOfSearch("?m=147&lang=en")).toEqual({ m: 147 });
    expect(placeOfSearch("?z=Prairies%20d'Astrub")).toEqual({ z: "Prairies d'Astrub" });
    expect(placeOfSearch("?lang=en")).toBeNull();
    expect(placeOfSearch("")).toBeNull();
  });

  it("finds the place in the data, or nothing for an unknown or mistyped one", () => {
    expect(resultOfPlace(snap, { d: 1 })).toMatchObject({ kind: "dungeon", dungeonId: 1 });
    expect(resultOfPlace(snap, { m: 147 })).toMatchObject({ kind: "monster", monsterId: 147 });
    expect(resultOfPlace(snap, { z: "Prairies d'Astrub" })).toMatchObject({ kind: "subarea", subarea: "Prairies d'Astrub" });
    expect(resultOfPlace(snap, { d: 2 })).toBeNull();
    expect(resultOfPlace(snap, placeOfSearch("?d=abc")!)).toBeNull();
    expect(resultOfPlace(snap, { z: "Nulle part" })).toBeNull();
  });

  it("names a search result's place", () => {
    expect(placeOfResult({ kind: "dungeon", label: "", info: "", dungeonId: 1 })).toEqual({ d: 1 });
    expect(placeOfResult({ kind: "subarea", label: "", info: "", subarea: "Prairies d'Astrub" })).toEqual({ z: "Prairies d'Astrub" });
    expect(placeOfResult({ kind: "monster", label: "", info: "", monsterId: 147 })).toEqual({ m: 147 });
  });

  it("writes the address: the place, the English interface, the rest kept", () => {
    const at = { pathname: "/app/", search: "?d=1&x=2", hash: "#ankama" };
    expect(addressOf(at, { m: 147 }, "fr")).toBe("/app/?x=2&m=147#ankama");
    expect(addressOf(at, null, "en")).toBe("/app/?x=2&lang=en#ankama");
    expect(addressOf({ pathname: "/app/", search: "?lang=en", hash: "" }, null, "fr")).toBe("/app/");
  });

  it("keeps the last place for the next visit", () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    expect(keptPlace(s)).toBeNull();
    keepPlace(s, { z: "Prairies d'Astrub" });
    expect(keptPlace(s)).toEqual({ z: "Prairies d'Astrub" });
    keepPlace(s, null);
    expect(keptPlace(s)).toBeNull();
    store.set("dofight.place", "{\"d\":\"1\"}");
    expect(keptPlace(s)).toBeNull();
  });
});

describe("sharing what the list shows (F20)", () => {
  it("writes a Songes group as a link and reads it back", () => {
    const group = { dreaming: true, level: 180, many: false, monsters: [{ id: 4291, count: 2, level: 180 }, { id: 4290, count: 1, level: null }] };
    const v = groupParam(group);
    expect(v).toBe("d180_4291x2l180_4290x1");
    expect(groupOfParam(v)).toEqual(group);
    expect(groupOfParam(groupParam({ dreaming: false, level: null, many: true, monsters: [{ id: 7, count: 3, level: 12 }] }))).toEqual({ dreaming: false, level: null, many: true, monsters: [{ id: 7, count: 3, level: 12 }] });
    // the address keeps it, and only it
    expect(placeOfSearch(`?g=${v}&lang=en`)).toEqual({ g: v });
    expect(addressOf({ pathname: "/app/", search: "?g=old&d=1", hash: "" }, { g: v }, "fr")).toBe(`/app/?g=${v}`);
  });

  it("reads the Cratère Minus's negative dungeon ids", () => {
    expect(placeOfSearch("?d=-102")).toEqual({ d: -102 });
    expect(placeOfSearch("?d=1-2")).toEqual({ d: NaN });
  });

  it("shares a group at the level each card shows now", () => {
    const g = { dreaming: true, level: 180, many: false, monsters: [{ id: 1, count: 1, level: 180 }, { id: 2, count: 2, level: 180 }] };
    expect(withLevels(g, (id) => (id === 1 ? 190 : undefined)).monsters).toEqual([{ id: 1, count: 1, level: 190 }, { id: 2, count: 2, level: 180 }]);
  });

  it("reads no group from a mistyped link", () => {
    for (const bad of ["", "d180", "d180_", "d180_x2", "d180_12x0", "q_12x1", "d180_12x1l", "d180_12x1_12x1"]) expect(groupOfParam(bad)).toBeNull();
  });

  it("names the place of what is shown: the group, the monster searched for, the dungeon, the sub-area", () => {
    const m = (id: number) => ({ id }) as never;
    const group = { dreaming: true, level: 180, many: false, monsters: [{ id: 1, count: 1, level: 180 }] };
    expect(placeOfRoom({ dungeon: null, title: "Groupe survolé · Niv. 180", monsters: [m(1)], group })).toEqual({ g: "d180_1x1l180" });
    expect(placeOfRoom({ dungeon: { id: 1 } as never, title: "Cour", monsters: [m(147)], pinned: 147 })).toEqual({ m: 147 });
    expect(placeOfRoom({ dungeon: { id: 1 } as never, title: "Cour", monsters: [m(147)] })).toEqual({ d: 1 });
    expect(placeOfRoom({ dungeon: null, title: "Prairies d'Astrub", monsters: [m(147)] })).toEqual({ z: "Prairies d'Astrub" });
    expect(placeOfRoom({ dungeon: null, title: "Bouftou", monsters: [m(5)], placeless: true })).toEqual({ m: 5 });
    // a village with no monsters: a link to it would open on « lien inconnu »
    expect(placeOfRoom({ dungeon: null, title: "Astrub", monsters: [], empty: true })).toBeNull();
  });

  it("links to the web version, in English when the interface is", () => {
    expect(shareLink({ d: 1 }, "fr")).toBe("https://dofight.github.io/app/?d=1");
    expect(shareLink({ z: "Prairies d'Astrub" }, "en")).toBe("https://dofight.github.io/app/?z=Prairies+d%27Astrub&lang=en");
    expect(shareLink({ g: "d180_1x1" }, "fr")).toBe("https://dofight.github.io/app/?g=d180_1x1");
  });

  it("keeps a shared group as the last place", () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    keepPlace(s, { g: "d180_1x1" });
    expect(keptPlace(s)).toEqual({ g: "d180_1x1" });
  });
});
