import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn } from "./webPage";

// A return visit with no link, from an English browser: the last place comes back, in English.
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
  await bootWebPanel({ languages: ["en-GB", "fr"], storage: { "dofight.place": JSON.stringify({ d: 1 }) } });
  await dataIn();
});

it("starts in the browser's language when the player chose none", () => {
  expect(document.getElementById("q")!.getAttribute("placeholder")).toBe("Monster, subarea or dungeon…");
});

it("shows the place of the last visit, and the address names it", async () => {
  await vi.waitFor(() => expect(document.querySelector("#room .roomhead")?.textContent).toContain("Royal Gobball's Court"));
  expect(location.search).toBe("?d=1&lang=en");
});
