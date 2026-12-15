import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COPY } from "../src/web/copy";
import { featuresHtml, trustHtml } from "../src/web/page";
import { shotSize } from "../src/web/shots";
import { extraChunks, stripMetadata, webpInfo } from "../e2e/webp";
import SHOTS from "../e2e/shots.json";

// The presentation's pictures: each <img> of the six sections in both languages says what it shows and has a file
// behind it, which e2e/shots.spec.ts makes from e2e/shots.json (`pnpm build:web`, then `pnpm shots`). The root's page
// shows them from the web page's build, under /app/.
const DIST = resolve(__dirname, "../dist-web");
const LANGS = ["fr", "en"] as const;

describe("the presentation's pictures (web/page.ts, e2e/shots.json)", () => {
  for (const lang of LANGS) {
    it(`each has its words, its size and its picture in the script (${lang})`, () => {
      const doc = new DOMParser().parseFromString(`<main>${featuresHtml(lang, "/app/")}${trustHtml(lang, "/app/")}</main>`, "text/html");
      const imgs = [...doc.querySelectorAll<HTMLImageElement>(".shot img")];
      expect(imgs).toHaveLength(11);
      const alts = new Map(COPY[lang].features.flatMap((f) => f.shots).map((s) => [s.id, s.alt]));
      for (const img of imgs) {
        const id = img.closest<HTMLElement>(".shot")!.dataset.shot!;
        expect(img.getAttribute("src")).toBe(`/app/shots/${lang}/${id}.webp`);
        // what it shows, as the copy says it, in this language (with the page's French typography: its apostrophes
        // and the thin space before a colon)
        const plain = (t: string) => t.replace(/’/g, "'").replace(/[\u202f\u00a0]/g, " ");
        const alt = plain(img.getAttribute("alt")!);
        expect(alt.length).toBeGreaterThan(5);
        expect(alt).toBe(plain(alts.get(id)!));
        expect([Number(img.getAttribute("width")), Number(img.getAttribute("height"))]).toEqual([shotSize(id).width, shotSize(id).height]);
        // the script takes it, with the same words
        const shot = SHOTS.shots.find((s) => s.id === id);
        expect(shot, id).toBeTruthy();
        expect(shot!.alt[lang]).toBe(alts.get(id));
      }
    });
  }

  it("lays each section's pictures over its own game backdrop, which comes as the section is scrolled to", () => {
    for (const lang of LANGS) {
      const doc = new DOMParser().parseFromString(`<main>${featuresHtml(lang, "/app/")}${trustHtml(lang, "/app/")}</main>`, "text/html");
      const feats = [...doc.querySelectorAll<HTMLElement>(".feat")];
      expect(feats).toHaveLength(6);
      for (const f of feats) {
        const bg = f.querySelector<HTMLImageElement>(".shots > img.bg")!;
        const id = f.id.replace(/^feat-/, "");
        expect(bg.getAttribute("src")).toBe(`/images/bg-${id}.webp`);
        expect(existsSync(resolve(__dirname, `../site/images/bg-${id}.webp`)), id).toBe(true);
        // a picture of nothing to read, and not part of the first screen (tools/web_check.mjs counts a style's url())
        expect(bg.getAttribute("alt")).toBe("");
        expect(bg.getAttribute("loading")).toBe("lazy");
      }
    }
  });

  it("takes exactly the pictures the page shows, each the panel or a sheet", () => {
    const ids = COPY.fr.features.flatMap((f) => f.shots.map((s) => s.id));
    expect(SHOTS.shots.map((s) => s.id)).toEqual(ids);
    // the hero shows one of them, the panel's, over the site's backdrop
    for (const lang of LANGS) expect(readFileSync(resolve(__dirname, `../site/${lang}/hero.html`), "utf8")).toContain(`src="/app/shots/${lang}/look-1.webp"`);
    expect(SHOTS.shots.every((s) => s.take === "panel" || s.take === "sheet")).toBe(true);
  });

  it.skipIf(!existsSync(resolve(DIST, "shots")))("has a file behind each one, in the web build, holding only its image", () => {
    let total = 0;
    for (const lang of LANGS) {
      for (const s of SHOTS.shots) {
        const file = resolve(DIST, "shots", lang, `${s.id}.webp`);
        expect(existsSync(file), file).toBe(true);
        const bytes = readFileSync(file);
        const info = webpInfo(bytes);
        expect([info.width, info.height]).toEqual([shotSize(s.id).width * 2, shotSize(s.id).height * 2]);
        expect(extraChunks(info)).toEqual([]);
        total += bytes.length;
      }
    }
    expect(total).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe("a picture's metadata (e2e/webp.ts)", () => {
  /** A WebP file of the given chunks (name, body). */
  const riff = (chunks: [string, number[]][]) => {
    const body = chunks.flatMap(([name, data]) => {
      const pad = data.length & 1 ? [0] : [];
      const n = data.length;
      return [...name.padEnd(4).split("").map((c) => c.charCodeAt(0)), n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24, ...data, ...pad];
    });
    const size = body.length + 4;
    return new Uint8Array([..."RIFF"].map((c) => c.charCodeAt(0)).concat([size & 255, (size >> 8) & 255, (size >> 16) & 255, size >>> 24], [..."WEBP"].map((c) => c.charCodeAt(0)), body));
  };
  // VP8X: flags (profile 0x20), then the canvas's width and height less one, on 3 bytes each: 680 x 1120
  const vp8x = (flags: number) => [flags, 0, 0, 0, 679 & 255, 679 >> 8, 0, 1119 & 255, 1119 >> 8, 0];

  it("finds a colour profile, EXIF or XMP, and takes them out", () => {
    const withProfile = riff([["VP8X", vp8x(0x20 | 0x08)], ["ICCP", [1, 2, 3, 4, 5]], ["VP8L", [0x2f, 0, 0, 0, 0]], ["EXIF", [9, 9]]]);
    const info = webpInfo(withProfile);
    expect(info.chunks).toEqual(["VP8X", "ICCP", "VP8L", "EXIF"]);
    expect([info.width, info.height]).toEqual([680, 1120]);
    expect(extraChunks(info)).toEqual(["ICCP", "EXIF"]);
    const clean = stripMetadata(withProfile);
    const after = webpInfo(clean);
    expect(after.chunks).toEqual(["VP8X", "VP8L"]);
    expect(extraChunks(after)).toEqual([]);
    expect(clean[20] & (0x20 | 0x08 | 0x04)).toBe(0); // the header no longer says it has them
    expect([after.width, after.height]).toEqual([680, 1120]);
  });

  it("refuses what is not a WebP file", () => {
    expect(() => webpInfo(new Uint8Array(30))).toThrow(/not a WebP/);
  });
});
