import { beforeAll, expect, it, vi } from "vitest";
import { bootWebPanel, dataIn } from "./webPage";

// A link to a dungeon the data does not hold (an old or mistyped link): the empty list says so.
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
  await bootWebPanel({ search: "?d=999999", storage: { "dofight.place": JSON.stringify({ d: 1 }) } });
  await dataIn();
});

it("says the link leads nowhere and points to the search", () => {
  expect(document.querySelector("#room .empty")!.textContent!.replace(/\s/g, " ")).toBe("Ce lien ne mène à aucun monstre, sous-zone ou donjon connu. Passe par la recherche.");
  expect(document.querySelector("#room .mob")).toBeNull();
});
