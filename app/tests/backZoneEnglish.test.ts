import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, expect, it, vi } from "vitest";

// The « Revenir à ta sous-zone » button names the zone read. In the English interface it named it in French
// (« Jardins à la Crème ») while the list header said "Creamy Gardens": it took the French room's title as it was.
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), Channel: class {} }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn(async () => null) }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => ({ readText: vi.fn(async () => ""), writeText: vi.fn(async () => {}) }));
vi.mock("@tauri-apps/api/window", () => {
  const win = {
    show: vi.fn(), hide: vi.fn(), isVisible: vi.fn(async () => true), setSize: vi.fn(), setPosition: vi.fn(), scaleFactor: vi.fn(async () => 1),
    setResizable: vi.fn(async () => {}), onResized: vi.fn(async () => () => {}), onMoved: vi.fn(async () => () => {}), onCloseRequested: vi.fn(async () => () => {}), isMinimized: vi.fn(async () => false),
    innerPosition: vi.fn(async () => ({ x: 0, y: 0 })), innerSize: vi.fn(async () => ({ width: 320, height: 1000 })),
  };
  return {
    getCurrentWindow: () => win, currentMonitor: vi.fn(async () => null), primaryMonitor: vi.fn(async () => null), cursorPosition: vi.fn(async () => ({ x: -1, y: -1 })),
    LogicalSize: class {}, LogicalPosition: class {}, PhysicalSize: class {}, PhysicalPosition: class {}, Window: { getByLabel: vi.fn(async () => null) },
  };
});

const DATA = resolve(__dirname, "../../data");

beforeAll(async () => {
  localStorage.setItem("dofight.settings", JSON.stringify({ lang: "en", reading: true, fromHeader: true, autoFight: false, autoSonge: false, hideWhenAway: false }));
  localStorage.setItem("dofight.placed", "1");
  localStorage.setItem("dofight.guide", "1");
  // the zone read before a reload: the Creamy Gardens
  sessionStorage.setItem("dofight.zone", JSON.stringify({ title: "Jardins à la Crème", dungeonId: null, monsterIds: [5678, 5679, 5680, 5681] }));
  const html = readFileSync(resolve(__dirname, "../index.html"), "utf-8");
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
  vi.stubGlobal("fetch", async (url: string) => {
    try {
      const text = readFileSync(resolve(DATA, url.replace(/^\//, "").replace(/\?.*$/, "")), "utf-8");
      return { ok: true, status: 200, json: async () => JSON.parse(text) };
    } catch {
      return { ok: false, status: 404, json: async () => null };
    }
  });
  await import("../src/main");
  await vi.waitFor(() => expect(document.querySelector("#room .roomhead")?.textContent).toContain("Creamy Gardens"), { timeout: 5000 });
});

it("names the zone to go back to in English, as the list header does", async () => {
  const q = document.getElementById("q") as HTMLInputElement;
  q.value = "Royal Gobball";
  q.dispatchEvent(new Event("input", { bubbles: true }));
  const item = await vi.waitFor(() => {
    const found = document.querySelector<HTMLElement>("#results .res-item");
    expect(found).toBeTruthy();
    return found!;
  });
  item.click();
  await vi.waitFor(() => expect(document.getElementById("backzone")!.hidden).toBe(false));
  expect(document.getElementById("backzone-name")!.textContent).toBe("Creamy Gardens");
});
