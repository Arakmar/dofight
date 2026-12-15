import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Desk, installDesk } from "../src/web/desk";

// A sheet's frame on the web page (web/frame.ts): what it does for the desk around it, on a phone and with a keyboard.

const layout = { narrow: true, noHover: true };
let desk: Desk;

beforeEach(() => {
  vi.resetModules();
  window.name = "peek";
  document.head.innerHTML = "";
  document.documentElement.removeAttribute("data-desk-layer");
  desk = installDesk(window, new Desk(window, null, undefined, { narrow: () => layout.narrow, noHover: () => layout.noHover }));
});
afterEach(() => {
  window.name = "";
});

async function frame() {
  const { deskOf } = await import("../src/web/frame");
  return deskOf();
}

it("closes its sheet on Escape, as the panel does, once the visitor clicked into it", async () => {
  await frame();
  const asked: string[] = [];
  desk.bus.listen("peek:close", "panel", (json) => asked.push(json!));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  expect(asked).toEqual(['{"label":"peek"}']);
});

it("on a phone, is laid out at the layer's width and its bar is not pulled off the panel", async () => {
  await frame();
  expect(document.documentElement.hasAttribute("data-desk-layer")).toBe(true);
  expect(document.head.querySelector("style")!.textContent).toContain("#peek{width:auto!important");
  // peekPage.ts listens on the document for a drag of the bar: it is not told
  const heard = vi.fn();
  document.addEventListener("pointermove", heard);
  document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 1 }));
  expect(heard).not.toHaveBeenCalled();
  // a wide page again: the sheet is beside the panel, it can be dragged away
  layout.narrow = false;
  window.dispatchEvent(new Event("resize"));
  expect(document.documentElement.hasAttribute("data-desk-layer")).toBe(false);
  document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 1 }));
  expect(heard).toHaveBeenCalledTimes(1);
  document.removeEventListener("pointermove", heard);
  layout.narrow = true;
});

it("leaves the panel's own page alone", async () => {
  window.name = "panel";
  await frame();
  expect(document.documentElement.hasAttribute("data-desk-layer")).toBe(false);
  const asked: string[] = [];
  desk.bus.listen("peek:close", "panel", (json) => asked.push(json!));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  expect(asked).toEqual([]);
});
