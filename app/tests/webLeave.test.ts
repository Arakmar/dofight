import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn, searchAndPick, type Booted } from "./webPage";

// The browser's Back button, as the panel takes part in it (web/back.ts runs in the desk's page): a place shown is
// told to the desk, and the desk's « leave » empties the list.
vi.stubEnv("VITE_WEB", "1");
vi.mock("@tauri-apps/api/core", () => import("../src/web/tauri/core"));
vi.mock("@tauri-apps/api/event", () => import("../src/web/tauri/event"));
vi.mock("@tauri-apps/api/app", () => import("../src/web/tauri/app"));
vi.mock("@tauri-apps/api/window", () => import("../src/web/tauri/window"));
vi.mock("@tauri-apps/plugin-updater", () => import("../src/web/tauri/updater"));
vi.mock("@tauri-apps/plugin-process", () => import("../src/web/tauri/process"));
vi.mock("@tauri-apps/plugin-opener", () => import("../src/web/tauri/opener"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../src/web/tauri/clipboard"));

let booted: Booted;
const told: { address: string; place: boolean }[] = [];

beforeAll(async () => {
  booted = await bootWebPanel();
  booted.desk.bus.listen("web:address", "desk", (json) => told.push(JSON.parse(json!)));
  await dataIn();
});

it("tells the desk the address of a place shown", async () => {
  await searchAndPick("Cour du Bouftou Royal", "Cour du Bouftou Royal");
  await vi.waitFor(() => expect(document.querySelectorAll("#room .mob").length).toBeGreaterThan(0));
  expect(told[told.length - 1]).toEqual({ address: "/app/panel.html?d=1", place: true });
});

it("leaves the place when the desk says Back left it: the empty list, the address and the next visit without it", async () => {
  booted.desk.bus.emit("web:leave");
  await vi.waitFor(() => expect(document.querySelector("#room .empty")?.textContent).toContain("Cherche un monstre"));
  expect(document.querySelectorAll("#room .mob")).toHaveLength(0);
  expect(location.search).toBe("");
  expect(localStorage.getItem("dofight.place")).toBeNull();
  expect(told[told.length - 1]).toEqual({ address: "/app/panel.html", place: false });
});
