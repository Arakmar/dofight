import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn } from "./webPage";

// The web page on a phone or a touch screen: the cursor is not put in the search at the start, where it would open
// the keyboard over the page before the visitor asked for anything (stage 2 put it there on every screen).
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
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: coarse)", media: query, addEventListener() {}, removeEventListener() {} }));
  await bootWebPanel({ firstVisit: true });
  await dataIn();
});

it("leaves the search unfocused on a touch screen, the empty sentence still pointing to it", () => {
  expect(document.querySelector("#room .empty")!.textContent).toContain("Cherche un monstre");
  expect(document.activeElement).not.toBe(document.getElementById("q"));
});
