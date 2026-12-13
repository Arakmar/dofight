import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

// the settings' example window (preview.html + previewPage.ts), Tauri replaced by inert stubs
const emitted: string[] = [];
// jsdom has no ResizeObserver nor document.fonts; the page only uses them to place the guide's bubble
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
if (!("fonts" in document)) Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } });
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async (event: string) => void emitted.push(event)),
}));

it("the eye in the example window's own bar asks the overlay to hide it (Fable's review, 2026-11-27)", async () => {
  // the test of the overlay's side called its « preview:hide » handler; nothing pressed the button itself
  const page = readFileSync("preview.html", "utf8");
  document.body.innerHTML = page.slice(page.indexOf("<body"), page.lastIndexOf("</body>")).replace(/^<body[^>]*>/, "");
  await import("../src/previewPage");
  (document.getElementById("preview-hide") as HTMLButtonElement).click();
  expect(emitted).toEqual(["preview:hide"]);
});
