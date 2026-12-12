import { describe, expect, it } from "vitest";
import { retarget, shownMonster, updateEffects } from "../src/sheetLevel";
import { monster, spell } from "./fixtures";

const dom = (html: string) => {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div;
};

describe("a sheet that follows its card's level", () => {
  it("takes the monster as the panel shows it: its Aventure self in an open sub-area", () => {
    const g = { level: 10, hp: 46, init: 109, ap: 6, mp: 2, res: { n: 0, e: 0, f: 0, w: 0, a: 0 } };
    const m = monster({ id: 8374, name: "Murhaine", adventure: { levelMin: 10, levelMax: 10, hpMin: 46, hpMax: 46, initMin: 109, initMax: 109, ap: 6, mp: 2, res: g.res, spellIds: [33777], grades: [g] } });
    expect(shownMonster(m, false).spellIds).toEqual([33777]);
    expect(shownMonster(m, true)).toBe(m);
  });

  it("finds the same spell in the redrawn spells, at its new level, or nothing", () => {
    const spells = new Map([
      [10205, spell({ id: 10205, name: "Bâton" })],
      [1010205, spell({ id: 1010205, spellId: 10205, name: "Bâton" })],
      [10208, spell({ id: 10208, name: "Autre" })],
    ]);
    const box = dom('<div class="spellbox"><button class="sp" data-spell="1010205"></button><button class="sp" data-spell="10208"></button></div>');
    expect(retarget(box, 10205, spells)?.dataset.spell).toBe("1010205");
    expect(retarget(box, 99999, spells)).toBeNull();
  });

  it("replaces a sheet's effects only, the rest of the window untouched", () => {
    const page = dom('<div class="pop"><div class="bar">grip</div><div class="effs"><div class="eff">46 à 54</div></div></div>');
    const bar = page.querySelector(".bar");
    expect(updateEffects(page, '<div class="pop"><div class="effs"><div class="eff">132 à 153</div></div></div>')).toBe(true);
    expect(page.querySelector(".eff")?.textContent).toBe("132 à 153");
    expect(page.querySelector(".bar")).toBe(bar);
    expect(updateEffects(dom("<div></div>"), "<div class='effs'></div>")).toBe(false);
  });
});
