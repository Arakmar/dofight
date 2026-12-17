import { describe, expect, it } from "vitest";
import { attachedSides, detachedStats, sidesAfterReload, resizedByPlayer, statsLevelTarget, type SideState } from "../src/sides";

it("keeps « peek » when no sheet was detached, or before its page answers", () => {
  expect(sidesAfterReload([])).toEqual({ side: "peek", detached: [] });
  expect(sidesAfterReload([{ label: "peek", detached: false }])).toEqual({ side: "peek", detached: [] });
});

it("sends the sheets to the window made after a detach, and keeps the detached one the player's (Ctrl+R, 2026-11-22)", () => {
  const r = sidesAfterReload([{ label: "peek", detached: true }, { label: "peek-2", detached: false }, { label: "peek-1", detached: true }]);
  expect(r).toEqual({ side: "peek-2", detached: ["peek", "peek-1"] });
});

it("asks for a new window when every side window was detached", () => {
  expect(sidesAfterReload([{ label: "peek", detached: true }])).toEqual({ side: null, detached: ["peek"] });
});

it("does not send the sheets to « peek » once the player closed it (detached then ✕, then a reload, 2026-11-22)", () => {
  expect(sidesAfterReload([{ label: "peek-1", detached: false }], false)).toEqual({ side: "peek-1", detached: [] });
  expect(sidesAfterReload([], false)).toEqual({ side: null, detached: [] });
});

it("lists the side windows still beside the panel after a reload, to hide them (a pinned sheet left on screen, Fable)", () => {
  expect(attachedSides([{ label: "peek", detached: true }, { label: "peek-2", detached: false }, { label: "peek-1", detached: false }])).toEqual(["peek-1", "peek-2"]);
  expect(attachedSides([])).toEqual([]);
});

it("takes a pinned sheet's new size for the player's resize only past rounding (resized beside the panel = detached, owner 2026-11-24)", () => {
  const base = { width: 640, height: 400 };
  expect(resizedByPlayer(base, { width: 640, height: 400 })).toBe(false); // the panel's own size, arriving late
  expect(resizedByPlayer(base, { width: 641, height: 398 })).toBe(false); // scaling rounds a pixel or two
  expect(resizedByPlayer(base, { width: 650, height: 400 })).toBe(true); // an edge pulled
  expect(resizedByPlayer(base, { width: 640, height: 380 })).toBe(true);
});

it("finds the stats sheets left detached again after a reload of the panel, as their pages said (F18)", () => {
  const states: SideState[] = JSON.parse(JSON.stringify([
    { label: "peek", detached: true, stats: { id: 7222, inDungeon: true, level: { kind: "grade", index: 1 } } },
    { label: "peek-1", detached: true },
    { label: "peek-2", detached: false, stats: { id: 36, inDungeon: false } }, // beside the panel: the panel hides it
    { label: "peek-3", detached: true, stats: { id: 36, inDungeon: false, level: { kind: "songe", level: 300 } } },
  ]));
  expect(detachedStats(states)).toEqual([
    ["peek", { id: 7222, inDungeon: true, level: { kind: "grade", index: 1 } }],
    ["peek-3", { id: 36, inDungeon: false, level: { kind: "songe", level: 300 } }],
  ]);
});

describe("which level a stats sheet's chip or Songes field writes (F18, owner 2026-12-17)", () => {
  const own = new Set(["peek-1"]);
  it("beside the panel, pinned from a panel card: that card's level, both ways", () => {
    expect(statsLevelTarget("peek", "peek", 7222, null, own)).toEqual({ panel: 7222 });
  });
  it("beside a card's own window, pinned from it: that window's level", () => {
    expect(statsLevelTarget("peek", "peek", null, "peek-4", own)).toEqual({ card: "peek-4" });
  });
  it("detached: its own level, whatever is pinned beside the panel now", () => {
    expect(statsLevelTarget("peek-1", "peek", 7222, null, own)).toEqual({ own: "peek-1" });
    expect(statsLevelTarget("peek-1", "peek-1", 7222, null, own)).toEqual({ own: "peek-1" });
  });
  it("nothing for a sheet that is not a stats sheet pinned, or a window the panel does not know", () => {
    expect(statsLevelTarget("peek", "peek", null, null, own)).toBeNull();
    expect(statsLevelTarget("peek-9", "peek", 7222, null, own)).toBeNull();
  });
});
