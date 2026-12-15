import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, expect, it, vi } from "vitest";
import { Desk, installDesk } from "../src/web/desk";

// The real panel page on the real Tauri shim (web/tauri/), as the web build runs it: the web's flags, the desk
// standing for the screen, the data from data/. The sheet's page is played by hand on the bus (jsdom loads no frame).
vi.stubEnv("VITE_WEB", "1");
vi.mock("@tauri-apps/api/core", () => import("../src/web/tauri/core"));
vi.mock("@tauri-apps/api/event", () => import("../src/web/tauri/event"));
vi.mock("@tauri-apps/api/app", () => import("../src/web/tauri/app"));
vi.mock("@tauri-apps/api/window", () => import("../src/web/tauri/window"));
vi.mock("@tauri-apps/plugin-updater", () => import("../src/web/tauri/updater"));
vi.mock("@tauri-apps/plugin-process", () => import("../src/web/tauri/process"));
vi.mock("@tauri-apps/plugin-opener", () => import("../src/web/tauri/opener"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../src/web/tauri/clipboard"));

const DATA = resolve(__dirname, "../../data");
const fetched: string[] = [];
let desk: Desk;
const sizes: { token: number }[] = [];
const placed: unknown[] = [];

beforeAll(async () => {
  localStorage.setItem("dofight.guide", "1");
  // a French browser: a page of the site starts in the browser's language (site.ts)
  Object.defineProperty(navigator, "languages", { value: ["fr-FR"], configurable: true });
  const html = readFileSync(resolve(__dirname, "../index.html"), "utf-8");
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
  const layer = document.createElement("div");
  const panel = document.createElement("div");
  document.body.append(layer, panel);
  // the desk of web.html: the panel's frame on the left, the page 1280 x 900
  Object.assign(window, { innerWidth: 1280, innerHeight: 900 });
  panel.getBoundingClientRect = () => ({ left: 12, top: 12, width: 340, height: 876 }) as DOMRect;
  desk = installDesk(window, new Desk(window, layer));
  desk.setPanel(panel);
  desk.addWindow("preview", "preview.html", { width: 320, height: 900 });
  desk.addWindow("peek", "peek.html", { width: 320, height: 200 });
  // the sheet's page (peekPage.ts): it lays the sheet out and tells its height
  desk.bus.listen("peek:render", "peek", (json) => {
    const { token } = JSON.parse(json!);
    sizes.push({ token });
    desk.bus.emit("peek:size", JSON.stringify({ token, height: 300, width: 420, label: "peek" }));
  });
  desk.bus.listen("peek:placed", "peek", (json) => placed.push(JSON.parse(json!)));
  vi.stubGlobal("fetch", async (url: string) => {
    fetched.push(url);
    try {
      const text = readFileSync(resolve(DATA, url.replace(/^\//, "").replace(/\?.*$/, "")), "utf-8");
      return { ok: true, status: 200, json: async () => JSON.parse(text) };
    } catch {
      return { ok: false, status: 404, json: async () => null };
    }
  });
  await import("../src/main");
  await vi.waitFor(() => expect(document.getElementById("status")!.textContent).toBe(""), { timeout: 5000 });
});

it("boots as the web build: its data with the release's version, and no English set for a French page", async () => {
  const { host } = await import("../src/host");
  expect(host.reads).toBe(false);
  expect(fetched).toContain(`/snapshot/monsters.json?v=${import.meta.env.VITE_DOFIGHT_VERSION ?? "0"}`);
  expect(fetched.filter((u) => u.includes("/en/"))).toEqual([]); // the reading is on by default: not read here
});

it("draws a room picked with the search", async () => {
  const q = document.getElementById("q") as HTMLInputElement;
  q.value = "Cour du Bouftou Royal";
  q.dispatchEvent(new Event("input", { bubbles: true }));
  const item = await vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>("#results .res-item")].find((el) => el.textContent?.includes("Cour du Bouftou Royal"));
    expect(found).toBeTruthy();
    return found!;
  });
  item.click();
  await vi.waitFor(() => expect(document.querySelectorAll("#room .mob").length).toBeGreaterThan(3));
  expect(document.querySelector("#room .roomhead")!.textContent).toContain("Cour du Bouftou Royal");
});

it("pins a spell's sheet in the sheet's frame, sized and placed beside the panel, then shown", async () => {
  // the spells come after the first list (main.ts SPELLS_LATER)
  const sp = await vi.waitFor(() => {
    const found = document.querySelector<HTMLElement>("#room .sp");
    expect(found).not.toBeNull();
    return found!;
  }, { timeout: 5000 });
  sp.click();
  await vi.waitFor(() => expect(placed).toHaveLength(1));
  // render → size → placed: the sheet's frame took the size it measured, beside the panel (on its right, where
  // there is room), level with the row (jsdom lays nothing out: the row's top is 0, so the panel's top)
  expect(sizes).toHaveLength(1);
  expect(desk.visible("peek")).toBe(true);
  expect(desk.rect("peek")).toEqual({ x: 12 + 340 + 4, y: 12, width: 420, height: 300 });
  // a second click closes it
  sp.click();
  await vi.waitFor(() => expect(desk.visible("peek")).toBe(false));
});
