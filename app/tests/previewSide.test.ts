import { describe, expect, it } from "vitest";
import { awayFromPanel, cardPlace, narrowed, previewRect, sideTop, widened } from "../src/previewSide";

const screen = { x: 0, y: 0, width: 1920, height: 1080 };

it("goes left of an overlay on the right half", () => {
  expect(previewRect({ x: 1590, y: 40, width: 320, height: 1000 }, screen)).toEqual({ x: 1270, y: 40, width: 320, height: 1000 });
});

it("goes right of an overlay on the left half", () => {
  expect(previewRect({ x: 10, y: 40, width: 320, height: 1000 }, screen)).toEqual({ x: 330, y: 40, width: 320, height: 1000 });
});

it("stays on the screen when space is short", () => {
  const r = previewRect({ x: 200, y: 40, width: 500, height: 900 }, { x: 0, y: 0, width: 1100, height: 1080 });
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.x + r.width).toBeLessThanOrEqual(1100);
});

it("works on a second monitor", () => {
  expect(previewRect({ x: 3500, y: 40, width: 320, height: 1000 }, { x: 1920, y: 0, width: 1920, height: 1080 }).x).toBe(3180);
});

it("narrows a sheet that asks for less width, against the panel on its left", () => {
  // the sheet is left of the panel (panel at x 1590): it keeps its edge next to the panel
  expect(narrowed({ x: 1266, y: 40, width: 320, height: 500 }, 1590, 260)).toEqual({ x: 1326, y: 40, width: 260, height: 500 });
});

it("narrows a sheet on the panel's right from its far edge", () => {
  expect(narrowed({ x: 334, y: 40, width: 320, height: 500 }, 10, 260)).toEqual({ x: 334, y: 40, width: 260, height: 500 });
});

it("never widens a sheet past the panel's width", () => {
  expect(narrowed({ x: 334, y: 40, width: 220, height: 500 }, 10, 260)).toEqual({ x: 334, y: 40, width: 220, height: 500 });
});

it("widens a sheet wider than the panel against the panel, and keeps it on screen", () => {
  const screen = { x: 0, y: 0, width: 1920, height: 1080 };
  // on the panel's left: it grows away from the panel
  expect(widened({ x: 1266, y: 40, width: 320, height: 500 }, 1590, 420, screen)).toEqual({ x: 1166, y: 40, width: 420, height: 500 });
  // on the right: from the panel's edge on
  expect(widened({ x: 334, y: 40, width: 320, height: 500 }, 10, 420, screen)).toEqual({ x: 334, y: 40, width: 420, height: 500 });
  // never off the screen
  expect(widened({ x: 1700, y: 40, width: 220, height: 500 }, 10, 420, screen)).toEqual({ x: 1500, y: 40, width: 420, height: 500 });
});

it("moves a wide sheet off the panel when its side has no room for it (Fable's review, 2026-11-27)", () => {
  // a 1280 px screen, a 320 px panel in the middle: 480 px free on its left, 480 on its right
  const screen = { x: 0, y: 0, width: 1280, height: 800 }, panel = { x: 480, y: 40, width: 320, height: 600 };
  // fits on its side: unchanged
  expect(widened({ x: 156, y: 40, width: 320, height: 500 }, 480, 420, screen, panel, 4).x).toBe(56);
  // a 600 px sheet fits on neither side: on the side where it covers the panel least, never onto the middle of it
  const small = { x: 0, y: 0, width: 1000, height: 800 }, mid = { x: 380, y: 40, width: 320, height: 600 };
  // 380 px free on the left, 300 on the right: the left one covers 220 px of the panel, the right one 300
  expect(widened({ x: 56, y: 40, width: 320, height: 500 }, 380, 600, small, mid, 4).x).toBe(0);
  // on the right with little room left there, it goes to the left, where it fits
  const wide = { x: 0, y: 0, width: 1300, height: 800 }, right = { x: 860, y: 40, width: 320, height: 600 };
  // 120 px free on the right, 860 on the left; picked on the right (as previewRect could for an example window)
  expect(widened({ x: 1184, y: 40, width: 116, height: 500 }, 860, 420, wide, right, 4).x).toBe(436);
});

it("keeps a preview between the panel's top and bottom, level with the row when it fits (owner, 2026-11-26)", () => {
  const panel = { y: 100, height: 800 }, screen = { y: 0, height: 1040 };
  expect(sideTop(400, 200, panel, screen)).toBe(400); // fits under the row
  expect(sideTop(850, 300, panel, screen)).toBe(600); // its bottom on the panel's bottom
  expect(sideTop(60, 200, panel, screen)).toBe(100); // its top on the panel's top
  expect(sideTop(500, 950, panel, screen)).toBe(90); // taller than the panel: from its top, kept on screen
});

describe("awayFromPanel (F7: a sheet beside a card's own window)", () => {
  const screen = { x: 0, y: 0, width: 1400, height: 900 };
  const card = { x: 700, y: 500, width: 340, height: 300 };
  it("goes on the side away from the panel when it fits", () => {
    expect(awayFromPanel(card, 10, screen, 8)).toBe(1048);
  });
  it("goes on the other side when it does not fit there, rather than over the card", () => {
    expect(awayFromPanel({ ...card, x: 1000 }, 10, screen, 8)).toBe(652);
  });
  it("is kept on screen when neither side fits", () => {
    expect(awayFromPanel({ ...card, width: 900, x: 400 }, 10, screen, 8)).toBe(500);
  });
});

describe("cardPlace (F7: a monster's card in its own window)", () => {
  const screen = { x: 0, y: 0, width: 1900, height: 1000 };
  const panel = { x: 1550, y: 40, width: 340, height: 900 };
  const near = { x: 1202, y: 40, width: 340, height: 900 }; // where the sheets go, left of the panel
  it("goes one step further out than the sheets", () => {
    expect(cardPlace(panel, near, screen, 8, 300, 200, [], 24)).toEqual({ x: 854, y: 200 });
  });
  it("goes past a card already open there", () => {
    const open = { x: 854, y: 150, width: 340, height: 400 };
    expect(cardPlace(panel, near, screen, 8, 300, 200, [open], 24)).toEqual({ x: 506, y: 200 });
  });
  it("cascades below the cards when no place is free", () => {
    const full = [854, 506, 158].map((x) => ({ x, y: 150, width: 340, height: 400 }));
    expect(cardPlace(panel, near, screen, 8, 300, 200, full, 24)).toEqual({ x: 854, y: 200 });
    expect(cardPlace(panel, near, screen, 8, 300, 100, full, 24)).toEqual({ x: 854, y: 174 });
  });
});

describe("awayFromPanel with other cards' windows (Fable, 2026-12-16)", () => {
  const screen = { x: 0, y: 0, width: 1900, height: 1000 };
  it("takes the other side rather than cover the next card", () => {
    const card = { x: 854, y: 200, width: 340, height: 400 };
    const next = { x: 506, y: 200, width: 340, height: 400 }; // further from the panel, on its right
    expect(awayFromPanel(card, 1550, screen, 8, [next])).toBe(1202);
  });
  it("still takes the side away from the panel when the other side is no better", () => {
    const card = { x: 854, y: 200, width: 340, height: 400 };
    const both = [{ x: 506, y: 200, width: 340, height: 400 }, { x: 1202, y: 200, width: 340, height: 400 }];
    expect(awayFromPanel(card, 1550, screen, 8, both)).toBe(506);
  });
});
