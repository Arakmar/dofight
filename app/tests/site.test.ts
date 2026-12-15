import { describe, expect, it } from "vitest";
import { addressOf, keepPlace, keptPlace, placeOfResult, placeOfSearch, resultOfPlace, startLang } from "../src/site";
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
