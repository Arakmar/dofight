import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn, type Booted } from "./webPage";

// The English page: its spells come after the first list too, the French and the English ones (main.ts SPELLS_LATER).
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
const held = new Promise<void>((r) => (release = r));
let booted: Booted;

beforeAll(async () => {
  booted = await bootWebPanel({
    search: "?d=1&lang=en",
    settings: { expandAll: true },
    hold: (path) => (path.endsWith("spells.json") ? held : undefined),
  });
});

it("draws the English list first, then its spells in English", async () => {
  await dataIn();
  await vi.waitFor(() => expect(document.querySelector("#room .roomhead")?.textContent).toContain("Royal Gobball"));
  expect(document.querySelectorAll("#room .sp")).toHaveLength(0);
  const spells = () => booted.fetched.filter((u) => u.includes("spells.json"));
  await vi.waitFor(() => expect(spells().length).toBe(2));
  release();
  await vi.waitFor(() => expect(document.querySelectorAll("#room .sp").length).toBeGreaterThan(3));
  expect(document.getElementById("room")!.textContent).toContain("Gobball Healing");
  expect(document.getElementById("room")!.textContent).not.toContain("Guérison Bouftou");
});
