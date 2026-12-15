import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Desk, installDesk } from "../src/web/desk";

// A sheet's frame on the web page (web/frame.ts): what it does for the desk around it, on a phone and with a keyboard.

// each test's desk has its layout; a finished test's frame (its listeners stay on the document) is made wide
let layout = { narrow: true, noHover: true };
let desk: Desk;

beforeEach(() => {
  vi.resetModules();
  layout = { narrow: true, noHover: true };
  window.name = "peek";
  document.head.innerHTML = "";
  document.documentElement.removeAttribute("data-desk-narrow");
  const own = layout;
  desk = installDesk(window, new Desk(window, null, undefined, { narrow: () => own.narrow, noHover: () => own.noHover }));
});
afterEach(() => {
  window.name = "";
  layout.narrow = false;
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
  expect(document.documentElement.hasAttribute("data-desk-narrow")).toBe(true);
  expect(document.head.querySelector("style")!.textContent).toContain("#peek{width:auto!important");
  // peekPage.ts listens on the document for a drag of the bar: it is not told
  const heard = vi.fn();
  document.addEventListener("pointermove", heard);
  document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 1 }));
  expect(heard).not.toHaveBeenCalled();
  // a wide page again: the sheet is beside the panel, it can be dragged away
  layout.narrow = false;
  window.dispatchEvent(new Event("resize"));
  expect(document.documentElement.hasAttribute("data-desk-narrow")).toBe(false);
  document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 1 }));
  expect(heard).toHaveBeenCalledTimes(1);
  document.removeEventListener("pointermove", heard);
});

it("in the panel's page on a phone, hides the settings' « Aperçu » and leaves Escape and dragging to the panel", async () => {
  window.name = "panel";
  await frame();
  // the example it shows is never shown on a phone (desk.ts): the eye did nothing there
  expect(document.documentElement.hasAttribute("data-desk-narrow")).toBe(true);
  expect(document.head.querySelector("style")!.textContent).toContain("html[data-desk-narrow] #eye{display:none}");
  const heard = vi.fn();
  document.addEventListener("pointermove", heard);
  document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 1 }));
  expect(heard).toHaveBeenCalledTimes(1);
  document.removeEventListener("pointermove", heard);
  const asked: string[] = [];
  desk.bus.listen("peek:close", "panel", (json) => asked.push(json!));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  expect(asked).toEqual([]);
});
