import { beforeEach, describe, expect, it, vi } from "vitest";
import { Bus, Desk, findDesk, installDesk } from "../src/web/desk";
import { BUDGET, FRENCH_DATA, overBudget } from "../src/web/budget";

// The web page's desk (web/desk.ts): the event bus the frames share and the windows it places for them, as Tauri
// does for the installed app's windows.

describe("the bus between the frames", () => {
  it("reaches every listener of the event, in every frame, the emitter's own included", () => {
    const bus = new Bus();
    const got: string[] = [];
    bus.listen("peek:render", "peek", (json) => got.push(`peek ${json}`));
    bus.listen("peek:render", "panel", (json) => got.push(`panel ${json}`));
    bus.listen("peek:size", "panel", () => got.push("wrong event"));
    bus.emit("peek:render", '{"token":1}');
    expect(got).toEqual(['peek {"token":1}', 'panel {"token":1}']);
  });

  it("forgets a frame's listeners when it goes, and one whose frame no longer runs", () => {
    const bus = new Bus();
    const got: string[] = [];
    bus.listen("e", "peek-1", () => got.push("peek-1"));
    bus.listen("e", "dead", () => {
      throw new Error("can't execute code from a freed script");
    });
    const id = bus.listen("e", "panel", () => got.push("panel"));
    bus.drop("peek-1");
    bus.emit("e");
    bus.unlisten(id);
    bus.emit("e");
    expect(got).toEqual(["panel"]);
    expect(bus.events("dead")).toEqual([]);
  });
});

describe("the windows on the desk", () => {
  let desk: Desk;
  let layer: HTMLElement;
  const box = (label: string) => layer.querySelector<HTMLElement>(`.desk-window[data-label="${label}"]`);

  beforeEach(() => {
    document.body.innerHTML = '<div id="layer"></div><div id="panel"></div>';
    layer = document.getElementById("layer")!;
    desk = new Desk(window, layer, { peek: "/app/peek.html", preview: "/app/preview.html" });
    const panel = document.getElementById("panel")!;
    panel.getBoundingClientRect = () => ({ left: 12, top: 12, width: 340, height: 876 }) as DOMRect;
    desk.setPanel(panel);
    desk.addWindow("peek", "/app/peek.html", { width: 320, height: 200 });
  });

  it("opens a window as a hidden frame named after its label, laid out at its size", () => {
    const frame = box("peek")!.querySelector("iframe")!;
    expect(frame.name).toBe("peek");
    expect(frame.getAttribute("src")).toBe("/app/peek.html");
    // hidden but laid out: a sheet measures itself before it is shown
    expect(box("peek")!.style.visibility).toBe("hidden");
    expect(box("peek")!.style.width).toBe("320px");
    expect(desk.visible("peek")).toBe(false);
  });

  it("sizes, places, shows and hides a sheet, and tells its page when its size changes", () => {
    const sizes: string[] = [];
    desk.onResized("peek", (w, h) => sizes.push(`${w}x${h}`));
    desk.setSize("peek", 420, 396.4);
    desk.setPosition("peek", 356, 492);
    desk.show("peek", true);
    expect(desk.rect("peek")).toEqual({ x: 356, y: 492, width: 420, height: 396 });
    expect(box("peek")!.style.cssText).toContain("left: 356px; top: 492px; width: 420px; height: 396px; visibility: visible");
    expect(box("peek")!.classList.contains("resizable")).toBe(true); // a pinned sheet: its edge detaches it
    expect(sizes).toEqual(["420x396"]);
    desk.hide("peek");
    expect(desk.visible("peek")).toBe(false);
  });

  it("leaves the panel where the page put it", () => {
    desk.setSize("panel", 100, 100);
    desk.setPosition("panel", 500, 500);
    desk.startDragging("panel");
    expect(desk.rect("panel")).toEqual({ x: 12, y: 12, width: 340, height: 876 });
    expect(desk.visible("panel")).toBe(true);
  });

  it("makes a new sheet window for the next sheets, at the first free label, and closes one with its listeners", () => {
    expect(desk.makeSide()).toBe("peek-1");
    expect(desk.makeSide()).toBe("peek-2");
    desk.bus.listen("peek:render", "peek-1", () => {});
    desk.close("peek-1");
    expect(desk.exists("peek-1")).toBe(false);
    expect(box("peek-1")).toBeNull();
    expect(desk.bus.events("peek-1")).toEqual([]);
    expect(desk.makeSide()).toBe("peek-1");
    expect(box("peek-1")!.querySelector("iframe")!.getAttribute("src")).toBe("/app/peek.html");
  });

  it("drags a sheet with the pointer until the button is released", () => {
    desk.setPosition("peek", 356, 492);
    desk.pointerMoved(400, 500, 1400, 600, 1);
    desk.startDragging("peek");
    desk.pointerMoved(450, 530, 1450, 630, 1);
    expect(desk.rect("peek")).toMatchObject({ x: 406, y: 522 });
    expect(desk.pointer()).toEqual({ x: 450, y: 530 });
    desk.pointerReleased();
    desk.pointerMoved(600, 600, 1600, 700, 0);
    expect(desk.rect("peek")).toMatchObject({ x: 406, y: 522 });
  });

  it("folds a detached sheet to its bar and back", () => {
    desk.setSize("peek", 420, 300);
    desk.detach("peek");
    expect(box("peek")!.classList.contains("detached")).toBe(true);
    desk.fold("peek", true, 34);
    expect(desk.rect("peek").height).toBe(34);
    expect(box("peek")!.style.maxHeight).toBe("34px");
    desk.fold("peek", false, 300);
    expect(desk.rect("peek").height).toBe(300);
    expect(box("peek")!.style.maxHeight).toBe("");
  });

  it("tells the panel when the page is resized", () => {
    const cb = vi.fn();
    desk.onResized("panel", cb);
    window.dispatchEvent(new Event("resize"));
    expect(cb).toHaveBeenCalledWith(340, 876);
  });
});

describe("the desk a page finds", () => {
  it("is its own, with no frames, when the page is opened alone", () => {
    const own = findDesk(window);
    expect(findDesk(window)).toBe(own);
    expect(own.exists("panel")).toBe(true);
    expect(own.exists("peek")).toBe(false);
    expect(() => own.makeSide()).toThrow();
    const desk = installDesk(window, new Desk(window));
    expect(findDesk(window)).toBe(desk);
  });
});

describe("the web build's size budget", () => {
  it("passes within it and names what is over", () => {
    const within = { js: 68 * 1024, css: 10.3 * 1024, frenchData: 1.7 * 1024 * 1024, total: 80 * 1024 * 1024 };
    expect(overBudget(within)).toEqual([]);
    expect(overBudget({ ...within, css: 12.5 * 1024 })).toEqual(["css: 12.5 KB > 12.0 KB"]);
    expect(BUDGET.css).toBe(12 * 1024); // 10 KB failed at 1.25.0 (stage 0: 10.3 KB)
  });

  it("measures the French data the app fetches at start", async () => {
    const asked: string[] = [];
    const { loadSnapshot } = await import("../src/load");
    await loadSnapshot(async (path) => (asked.push(path), path.endsWith("s.json") && !path.includes("index") ? [] : {})).catch(() => {});
    expect([...asked].sort()).toEqual([...FRENCH_DATA].sort());
  });
});
