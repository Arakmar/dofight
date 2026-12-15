import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, expect, it, vi } from "vitest";

// The English interface needs the English files before its first list. They were fetched once the French data was
// in and processed, one set after the other: 22.6 s to the first list on a slow phone network (web stage 0,
// 2026-12-14). They need nothing from the French data: both are asked for at once.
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
const fetched: string[] = [];
const english = () => fetched.filter((u) => u.includes("/en/") || u.includes("summaries/en.json"));

beforeAll(async () => {
  localStorage.setItem("dofight.settings", JSON.stringify({ lang: "en", reading: false, readingBefore: ["fromHeader"], fromHeader: false, autoFight: false, autoSonge: false, hideWhenAway: false }));
  localStorage.setItem("dofight.placed", "1");
  localStorage.setItem("dofight.guide", "1");
  const html = readFileSync(resolve(__dirname, "../index.html"), "utf-8");
  document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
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

it("asks for the English files with the French ones, not once the French are in", () => {
  // grades.json is asked for once the other French files are in
  const grades = fetched.indexOf("/snapshot/grades.json");
  expect(grades).toBeGreaterThan(0);
  expect(fetched.indexOf("/snapshot/en/monsters.json")).toBeGreaterThanOrEqual(0);
  expect(fetched.indexOf("/snapshot/en/monsters.json")).toBeLessThan(grades);
  expect(english().filter((u) => u === "/snapshot/en/monsters.json")).toHaveLength(1); // once
});

it("draws in English with them", () => {
  expect(document.querySelector("#q")!.getAttribute("placeholder")).not.toMatch(/Monstre/);
});
