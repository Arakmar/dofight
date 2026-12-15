// The presentation's eleven pictures, in French and in English (22 files), taken from the built web page:
// `pnpm build:web`, then `pnpm shots`. Each goes to dist-web/shots/<lang>/<id>.webp, where the presentation shows it
// (web/page.ts), so the page and its pictures always come from the same build.
//
// The page is opened in its pictures' mode (« ?shots=1 », host.ts): it shows what the installed app does with the
// game's screen, and this script plays the screen, sending the panel what the reading would (« screen:tick » with
// the zone header's two lines, « screen:songe » with a group's tooltip), shaped like tests/fixtures/ocr-lines.json.
// The app's own header parsing, Songes detection and director then do what they do in the app. Nothing else enters
// a picture: no game, no player, guild or character name.
//
// Each picture is taken twice, each time in a fresh browser, and must come out byte for byte the same; each file
// holds the image and nothing else (no colour profile, EXIF or XMP), and the 22 stay under 1.5 MB together.
import { expect, test, type Browser, type Frame, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { extraChunks, stripMetadata, webpInfo } from "./webp";
import { shotSize } from "../src/web/shots";
import SHOTS from "./shots.json" with { type: "json" };

type Lang = "fr" | "en";
type Text = string | Record<Lang, string>;
type Step =
  | { tick: string[] }
  | { songe: string[] }
  | { type: string; text: Text }
  | { click: string };
interface Shot {
  id: string;
  link?: string;
  alt: Record<Lang, string>;
  settings?: Record<string, unknown>;
  store?: Record<string, unknown>;
  steps: Step[];
  take: "panel" | "sheet";
}

const OUT = resolve(import.meta.dirname, "../dist-web/shots");
const LANGS: Lang[] = ["fr", "en"];
/** WebP quality: text stays sharp at 2x, and the 22 files fit their budget. */
const QUALITY = 82;
const BUDGET = 1.5 * 1024 * 1024;
const shots = SHOTS.shots as Shot[];
const only = process.env.DOFIGHT_SHOTS_ONLY?.split(",");

const say = (t: Text, lang: Lang) => (typeof t === "string" ? t : t[lang]);

/** The pictures' font, the same on every computer that takes them. The app asks for Segoe UI, then the system's
 * own (styles.css --body): on Linux, where the pictures are made (the Playwright image, .github/workflows), that is
 * whatever font the image has, wider than Segoe UI, and a picture would wrap where the app does not. Selawik is
 * Microsoft's open font drawn to Segoe UI's measures (SIL OFL 1.1, e2e/fonts/OFL.txt), so the pictures read as the
 * app does on Windows. Only the script uses it: nothing of it is in the web build. */
const FONT = "Dofight Shots";
const FONT_FILES = { 400: "selawk.woff2", 600: "selawksb.woff2", 700: "selawkb.woff2" } as const;
const FONT_CSS =
  Object.entries(FONT_FILES)
    .map(([weight, file]) => {
      const data = readFileSync(resolve(import.meta.dirname, "fonts", file)).toString("base64");
      return `@font-face{font-family:"${FONT}";font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
    })
    .join("") + `:root{--body:"${FONT}",sans-serif!important}`;

/** The zone header as the reading gives it (ocr.rs): its lines in the top-left corner of the game's window. */
const header = (lines: string[]) => lines.map((text, i) => ({ text, x: 8, y: 43 + i * 22, w: text.length * 8, h: 14 }));
/** A group's tooltip as the Songes reading gives it: the level, the experience, then a monster a line. */
const tooltip = (lines: string[]) => lines.map((text, i) => ({ text, x: i === 0 ? 346 : 295, y: i === 0 ? 7 : 33 + (i - 1) * 18, w: text.length * 7, h: 12 }));

/** The page's link for a shot: its pictures' mode, its language, its place, and what it remembers. */
function linkOf(shot: Shot, lang: Lang): string {
  const store: Record<string, unknown> = { "dofight.guide": "1", "dofight.placed": "1", ...shot.store };
  if (shot.settings) store["dofight.settings"] = shot.settings;
  const place = new URLSearchParams(shot.link?.replace(/^\?/, "") ?? "");
  const q = new URLSearchParams({ shots: "1", lang, ...Object.fromEntries(place), store: JSON.stringify(store) });
  return `./?${q}`;
}

const panelOf = (page: Page): Frame => {
  const frame = page.frame({ name: "panel" });
  if (!frame) throw new Error("no panel frame");
  return frame;
};

/** Sends the panel what the screen reading would (web/tauri/event.ts: the desk's bus, as JSON). */
const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(([e, p]) => (window as unknown as { __dofightDesk: { bus: { emit(e: string, j: string): void } } }).__dofightDesk.bus.emit(e, p), [event, JSON.stringify(payload)] as const);

/** Waits until nothing is loading or moving: no request for a while, every picture in every frame decoded, the fonts
 * in, two frames painted. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  // the panel and its sheets (the page around them is not in the pictures, and its own are loaded lazily)
  for (const frame of page.frames().filter((f) => f !== page.mainFrame())) {
    await frame.evaluate(async (font) => {
      // every weight in, and in use: a picture never falls back to the computer's own font unnoticed
      await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 14px "${font}"`)));
      if (location.protocol.startsWith("http") && getComputedStyle(document.body).fontFamily.split(",")[0].replace(/"/g, "") !== font) throw new Error(`${location.pathname}: not drawn in ${font}`);
      await document.fonts.ready;
      await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = r), (i.onerror = r)))));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, FONT);
  }
  await page.waitForTimeout(400); // events are delivered a task later (event.ts), and the sheet is placed after it measures itself
  await page.waitForLoadState("networkidle");
}

async function run(page: Page, step: Step, lang: Lang): Promise<void> {
  const panel = panelOf(page);
  // a new zone counts once read twice in a row (screen/director.ts): the app reads again at once (read_again)
  if ("tick" in step) {
    for (let i = 0; i < 2; i++) await emit(page, "screen:tick", { front: true, lines: header(step.tick), error: null, bar: "calm" });
  }
  else if ("songe" in step) await emit(page, "screen:songe", tooltip(step.songe));
  else if ("type" in step) {
    await panel.locator(step.type).fill(say(step.text, lang));
  } else if ("click" in step) await panel.locator(step.click).first().click();
  await settle(page);
}

/** One picture, in a fresh browser: the page opened, the steps played, the panel or its sheet taken as WebP. */
async function take(browser: Browser, shot: Shot, lang: Lang): Promise<Buffer> {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    deviceScaleFactor: 2,
    locale: lang === "fr" ? "fr-FR" : "en-GB",
    timezoneId: "Europe/Paris",
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  // no caret, no transition: the same picture every time; and the pictures' font (FONT)
  await ctx.addInitScript((font: string) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "*,*::before,*::after{caret-color:transparent!important;transition:none!important;animation:none!important}" + font;
      document.head.append(style);
    });
  }, FONT_CSS);
  const page = await ctx.newPage();
  try {
    // the spells come after the first list (main.ts SPELLS_LATER): every step waits for them, and for the English ones
    const spells = (lang === "fr" ? ["/snapshot/spells.json"] : ["/snapshot/spells.json", "/snapshot/en/spells.json"]).map((path) =>
      page.waitForResponse((r) => new URL(r.url()).pathname.endsWith(path) && r.ok(), { timeout: 60_000 }).then((r) => r.finished()),
    );
    await page.goto(linkOf(shot, lang));
    const panel = panelOf(page);
    await expect(panel.locator("#status")).toHaveText("", { timeout: 60_000 });
    await Promise.all(spells);
    await settle(page);
    for (const step of shot.steps) await run(page, step, lang);
    // the pointer away from the panel: no hover in the picture; the page around the panel out of the way (a sheet
    // shorter than its picture shows the page's background under it, never the presentation's own pictures loading)
    await page.mouse.move(1270, 990);
    await page.addStyleTag({ content: "#desk-banner,#desk-content{visibility:hidden!important}" });
    await settle(page);
    const { width, height } = shotSize(shot.id);
    const target = shot.take === "panel" ? page.locator("#desk-panel") : page.locator('.desk-window[data-label^="peek"]:visible');
    await expect(target).toHaveCount(1);
    const box = (await target.boundingBox())!;
    const cdp = await ctx.newCDPSession(page);
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "webp",
      quality: QUALITY,
      clip: { x: box.x, y: box.y, width, height, scale: 2 }, // twice the pixels, for sharp screens
    });
    // the screenshot carries the screen's colour profile: out, with anything else that is not the image
    return Buffer.from(stripMetadata(Buffer.from(data, "base64")));
  } finally {
    await ctx.close();
  }
}

test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  if (!existsSync(resolve(OUT, ".."))) throw new Error("no dist-web: run « pnpm build:web » first");
});

for (const lang of LANGS) {
  for (const shot of shots) {
    if (only && !only.includes(shot.id)) continue;
    test(`${lang}/${shot.id}`, async ({ browser }, info) => {
      const first = await take(browser, shot, lang);
      const again = await take(browser, shot, lang);
      if (!first.equals(again)) {
        // both kept with the test's results, to see what moved
        writeFileSync(info.outputPath("first.webp"), first);
        writeFileSync(info.outputPath("again.webp"), again);
      }
      expect(first.equals(again), "the same picture, taken twice").toBe(true);
      const { width, height } = shotSize(shot.id);
      const webp = webpInfo(first);
      expect([webp.width, webp.height]).toEqual([width * 2, height * 2]);
      expect(extraChunks(webp)).toEqual([]);
      mkdirSync(join(OUT, lang), { recursive: true });
      writeFileSync(join(OUT, lang, `${shot.id}.webp`), first);
    });
  }
}

test("every picture is there, holds only its image, and all stay under their budget", () => {
  test.skip(!!only, "only some pictures were taken");
  let total = 0;
  for (const lang of LANGS) {
    for (const shot of shots) {
      const file = join(OUT, lang, `${shot.id}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(extraChunks(webpInfo(readFileSync(file))), file).toEqual([]);
      total += statSync(file).size;
    }
  }
  console.log(`${LANGS.length * shots.length} pictures, ${(total / 1024).toFixed(0)} KB`);
  expect(total).toBeLessThan(BUDGET);
});
