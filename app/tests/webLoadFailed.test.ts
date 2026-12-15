import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn } from "./webPage";

// The data over the network failed (the web version): a message and « Réessayer », which works once it comes back.
vi.stubEnv("VITE_WEB", "1");
vi.mock("@tauri-apps/api/core", () => import("../src/web/tauri/core"));
vi.mock("@tauri-apps/api/event", () => import("../src/web/tauri/event"));
vi.mock("@tauri-apps/api/app", () => import("../src/web/tauri/app"));
vi.mock("@tauri-apps/api/window", () => import("../src/web/tauri/window"));
vi.mock("@tauri-apps/plugin-updater", () => import("../src/web/tauri/updater"));
vi.mock("@tauri-apps/plugin-process", () => import("../src/web/tauri/process"));
vi.mock("@tauri-apps/plugin-opener", () => import("../src/web/tauri/opener"));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => import("../src/web/tauri/clipboard"));

let down = true;

beforeAll(async () => {
  await bootWebPanel({ fails: (path) => down && path === "snapshot/monsters.json" });
});

it("says the data could not be loaded, and offers to try again", async () => {
  await vi.waitFor(() => expect(document.getElementById("data-retry")).not.toBeNull(), { timeout: 8000 });
  expect(document.getElementById("status")!.textContent!.replace(/\s/g, " ")).toBe("Les données n’ont pas pu être chargées. Vérifie ta connexion, puis réessaie. Réessayer");
  expect(document.getElementById("status")!.textContent).not.toContain("réinstalle");
});

it("loads the data again on « Réessayer »", async () => {
  down = false;
  document.getElementById("data-retry")!.click();
  expect(document.getElementById("status")!.textContent).toBe("Chargement des données…");
  await dataIn();
  expect(document.querySelector("#room .empty")).not.toBeNull();
});
