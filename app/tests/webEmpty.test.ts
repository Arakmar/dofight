import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn, seen } from "./webPage";

// A first visit to the web version: no link, nothing saved. One sentence, the cursor in the search, no guide.
vi.stubEnv("VITE_WEB", "1");
vi.mock("@tauri-apps/api/core", () => import("../src/web/tauri/core"));
vi.mock("@tauri-apps/api/event", () => import("../src/web/tauri/event"));
vi.mock("@tauri-apps/api/app", () => import("../src/web/tauri/app"));
vi.mock("@tauri-apps/api/window", () => import("../src/web/tauri/window"));
vi.mock("@tauri-apps/plugin-updater", () => import("../src/web/tauri/updater"));
vi.mock("@tauri-apps/plugin-process", () => import("../src/web/tauri/process"));
vi.mock("@tauri-apps/plugin-opener", () => import("../src/web/tauri/opener"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../src/web/tauri/clipboard"));

beforeAll(async () => {
  await bootWebPanel({ firstVisit: true });
  await dataIn();
});

it("says in one sentence that the search is the way, with the cursor in it", () => {
  expect(document.querySelector("#room .empty")!.textContent!.replace(/\s/g, " ")).toBe("Cherche un monstre, une sous-zone ou un donjon : le détail des monstres s’affiche ici.");
  expect(document.activeElement).toBe(document.getElementById("q"));
});

it("never opens the guide by itself (it sets up the screen reading)", () => {
  expect(seen(document.getElementById("view-guide"))).toBe(false);
  expect(document.getElementById("view-main")!.hidden).toBe(false);
});

it("leaves the address and the next visit empty", () => {
  expect(location.search).toBe("");
  expect(localStorage.getItem("dofight.place")).toBeNull();
});
