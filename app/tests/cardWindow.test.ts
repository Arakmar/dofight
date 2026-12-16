// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { drawCard } from "../src/render/cardWindow";

const card = (stats: string, rest = "") => `<div class="mob peek card-own" data-monster="1"><div class="mh">Bwork</div><div class="lvlstats" data-monster="1">${stats}</div>${rest}</div>`;
const lvl = (value: string) => `<div class="lvl stats"><span class="lvlrow"><label class="songelvl"><input type="number" value="${value}"></label></span><span>480</span></div>`;
const res = '<div class="resrow"><span class="r">2 %</span></div>';

describe("drawCard (F7: a monster's card in its own window)", () => {
  it("puts its bar on top the first time", () => {
    const box = document.createElement("div");
    drawCard(box, card(lvl("")));
    expect(box.querySelector(".mob > .peek-bar")).not.toBeNull();
  });

  it("keeps the level field being typed in, its bar, and « + N autres sorts » opened", () => {
    const box = document.createElement("div");
    drawCard(box, card(lvl(""), '<details class="spmore"><summary>+2</summary></details>'));
    const field = box.querySelector("input")!;
    const bar = box.querySelector(".peek-bar");
    box.querySelector("details")!.open = true;
    drawCard(box, card(lvl("60"), '<details class="spmore"><summary>+2</summary></details>'));
    expect(box.querySelector("input")).toBe(field);
    expect(field.value).toBe("60");
    expect(box.querySelector(".peek-bar")).toBe(bar);
    expect(box.querySelector("details")!.open).toBe(true);
  });

  it("follows a display setting that takes a part of its stats away (the resistances)", () => {
    const box = document.createElement("div");
    drawCard(box, card(lvl("") + res));
    drawCard(box, card(lvl("")));
    expect(box.querySelector(".resrow")).toBeNull();
    expect(box.querySelectorAll(".lvlstats")).toHaveLength(1);
  });
});
