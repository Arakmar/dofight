import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

// the settings' example window (preview.html + previewPage.ts), Tauri replaced by inert stubs
const emitted: string[] = [];
const payloads: unknown[] = [];
// jsdom has no ResizeObserver nor document.fonts; the page only uses them to place the guide's bubble
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
if (!("fonts" in document)) Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } });
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async (event: string, payload?: unknown) => {
    emitted.push(event);
    payloads.push(payload);
  }),
}));

it("the eye in the example window's own bar asks the overlay to hide it (Fable's review, 2026-11-27)", async () => {
  // the test of the overlay's side called its « preview:hide » handler; nothing pressed the button itself
  const page = readFileSync("preview.html", "utf8");
  document.body.innerHTML = page.slice(page.indexOf("<body"), page.lastIndexOf("</body>")).replace(/^<body[^>]*>/, "");
  await import("../src/previewPage");
  (document.getElementById("preview-hide") as HTMLButtonElement).click();
  expect(emitted).toEqual(["preview:hide"]);
});

it("a boss's « Songes » chip in the example asks for its sheet by monster id, not a monster numbered NaN (Fable, 2026-12-16)", async () => {
  await import("../src/previewPage");
  const preview = document.getElementById("preview")!;
  preview.innerHTML = `<div class="mechs"><button class="mech songes" data-songes="6654">Songes</button></div>`;
  emitted.length = 0;
  payloads.length = 0;
  preview.querySelector(".mech")!.dispatchEvent(new Event("pointerover", { bubbles: true }));
  await vi.waitFor(() => expect(emitted).toContain("preview:peek"), { timeout: 1000 });
  expect(payloads[emitted.indexOf("preview:peek")]).toMatchObject({ songes: 6654 });
});

it("the stats sheet's chevron in the example asks for that monster's stats sheet on hover (F18)", async () => {
  await import("../src/previewPage");
  const preview = document.getElementById("preview")!;
  preview.innerHTML = `<div class="mob" data-monster="8037" data-open="true"><span class="initmore"><span>300</span><button type="button" class="allstats" data-stats="8037"></button></span></div>`;
  emitted.length = 0;
  payloads.length = 0;
  preview.querySelector(".allstats")!.dispatchEvent(new Event("pointerover", { bubbles: true }));
  // the sheet before it goes first (null), as the pointer leaves it; then this one's
  const asked = () => payloads.filter((p, k) => emitted[k] === "preview:peek" && p !== null);
  await vi.waitFor(() => expect(asked()).toHaveLength(1), { timeout: 1000 });
  expect(asked()[0]).toMatchObject({ stats: 8037 });
  expect(asked()[0]).not.toHaveProperty("id");
});
