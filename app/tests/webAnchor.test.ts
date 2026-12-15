import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { presentationTarget } from "../src/site";

// The presentation left the page at /app/ for the site's root (owner, 2026-12-15). The README, the old site and
// players link to two of its parts there (`/app/#ankama`, `/app/#features`): those links go to the root's, in the
// link's language, before anything of the page at /app/ loads. Every other address of /app/ stays where it is.

describe("an old link to a part of the presentation", () => {
  it("goes to the root's page of its language", () => {
    expect(presentationTarget("", "#ankama")).toBe("/#ankama");
    expect(presentationTarget("", "#features")).toBe("/#features");
    expect(presentationTarget("?lang=en", "#ankama")).toBe("/en/#ankama");
    expect(presentationTarget("?lang=en", "#features")).toBe("/en/#features");
    expect(presentationTarget("?lang=fr", "#ankama")).toBe("/#ankama");
    expect(presentationTarget("?d=93&lang=en", "#features")).toBe("/en/#features");
  });

  it("leaves every other address of the page alone: places, languages, other anchors", () => {
    for (const [search, hash] of [["", ""], ["?d=93", ""], ["?m=3416", ""], ["?z=Jardins%20%C3%A0%20la%20Cr%C3%A8me", ""], ["?lang=en", ""], ["", "#"], ["", "#desk-panel"], ["", "#reads"], ["", "#%E0%A4%A"]]) {
      expect(presentationTarget(search, hash), `${search}${hash}`).toBeNull();
    }
  });

  it("runs in the page before its own code (web.html, vite.web.config.ts), and the page itself no longer looks for the anchor", () => {
    const html = readFileSync(resolve(__dirname, "../web.html"), "utf-8");
    expect(html.indexOf("<!-- redirect -->")).toBeGreaterThan(0);
    expect(html.indexOf("<!-- redirect -->")).toBeLessThan(html.indexOf('<script type="module"'));
    const config = readFileSync(resolve(__dirname, "../vite.web.config.ts"), "utf-8");
    expect(config).toMatch(/presentationTarget\.toString\(\)/);
    expect(config).toMatch(/location\.replace\(to\)/); // no new entry: Back does not come back to the redirect
    // written as it is into the page: it must stand on its own
    const fn = new Function(`return (${presentationTarget.toString()})`)() as typeof presentationTarget;
    expect(fn("?lang=en", "#ankama")).toBe("/en/#ankama");
    const desk = readFileSync(resolve(__dirname, "../src/web/deskPage.ts"), "utf-8");
    expect(desk).not.toMatch(/presentationAnchor|showAnchor/);
  });
});
