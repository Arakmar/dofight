import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn, type Booted } from "./webPage";

// The web version draws its first list before the spells are in (9 MB of the 15, about 4 s on a slow phone network),
// then loads them; what shows spells before they arrive waits for them. The installed app reads them with the rest
// (load.test.ts, and every other test of the panel).
vi.stubEnv("VITE_WEB", "1");
vi.mock("@tauri-apps/api/core", () => import("../src/web/tauri/core"));
vi.mock("@tauri-apps/api/event", () => import("../src/web/tauri/event"));
vi.mock("@tauri-apps/api/app", () => import("../src/web/tauri/app"));
vi.mock("@tauri-apps/api/window", () => import("../src/web/tauri/window"));
vi.mock("@tauri-apps/plugin-updater", () => import("../src/web/tauri/updater"));
vi.mock("@tauri-apps/plugin-process", () => import("../src/web/tauri/process"));
vi.mock("@tauri-apps/plugin-opener", () => import("../src/web/tauri/opener"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../src/web/tauri/clipboard"));

let release!: () => void;
const spellsHeld = new Promise<void>((r) => (release = r));
let booted: Booted;
const rendered: string[] = [];

beforeAll(async () => {
  // a link to the Cour du Bouftou Royal, every card unfolded: the spells would show at once if they were in
  booted = await bootWebPanel({
    search: "?d=1",
    settings: { expandAll: true },
    hold: (path) => (path === "snapshot/spells.json" ? spellsHeld : undefined),
  });
  booted.desk.bus.listen("peek:render", "peek", (json) => rendered.push(JSON.parse(json!).html));
});

it("draws the first list while the spells are still on their way", async () => {
  await dataIn();
  await vi.waitFor(() => expect(document.querySelectorAll("#room .mob").length).toBeGreaterThan(3));
  expect(document.querySelector("#room .roomhead")!.textContent).toContain("Cour du Bouftou Royal");
  expect(document.querySelectorAll("#room .sp")).toHaveLength(0);
  // asked once the list is drawn, after every other file
  await vi.waitFor(() => expect(booted.fetched.some((u) => u.includes("/snapshot/spells.json"))).toBe(true));
  const last = booted.fetched.findIndex((u) => u.includes("/snapshot/spells.json"));
  expect(last).toBe(booted.fetched.length - 1);
});

it("keeps a sheet asked for before the spells until they are in, then shows it with them", async () => {
  const id = Number(document.querySelector<HTMLElement>("#room .mob.boss")!.dataset.monster);
  booted.desk.bus.emit("preview:peek", JSON.stringify({ id, top: 0 }));
  await new Promise((r) => setTimeout(r, 50));
  expect(rendered).toEqual([]); // no card without its spells
  release();
  await vi.waitFor(() => expect(rendered).toHaveLength(1));
  expect(rendered[0]).toContain('class="sp');
});

it("draws the list again with its spells once the sheet open meanwhile goes (drawing it closes a sheet)", async () => {
  await new Promise((r) => setTimeout(r, 50));
  expect(document.querySelectorAll("#room .sp")).toHaveLength(0);
  booted.desk.bus.emit("preview:peek", "null"); // the pointer leaves the example: the sheet goes
  await vi.waitFor(() => expect(document.querySelectorAll("#room .sp").length).toBeGreaterThan(3));
});
