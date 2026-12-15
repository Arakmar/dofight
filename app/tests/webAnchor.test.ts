import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { presentationAnchor } from "../src/site";

// The README and the site link to Ankama's rules on the web page (`/app/#ankama`). On a phone the page opens on its
// « Dofight » tab, and the block is in the « App » tab: the link has to show that tab, or the visitor lands on the
// search and never sees what was linked.

describe("a link to a part of the presentation", () => {
  it("names Ankama's rules and the presentation, and nothing else", () => {
    expect(presentationAnchor("#ankama")).toBe("ankama");
    expect(presentationAnchor("#features")).toBe("features");
    expect(presentationAnchor("")).toBeNull();
    expect(presentationAnchor("#")).toBeNull();
    expect(presentationAnchor("#desk-panel")).toBeNull();
  });

  it("shows the « App » tab on a phone, at the start and when the address changes", () => {
    const src = readFileSync(resolve(__dirname, "../src/web/deskPage.ts"), "utf-8");
    const fn = src.slice(src.indexOf("function showAnchor"), src.indexOf("showAnchor();"));
    expect(fn).toMatch(/presentationAnchor\(location\.hash\)/);
    expect(fn).toMatch(/if \(narrow\(\)\) showTab\("app"\)/);
    expect(fn).toMatch(/scrollIntoView/);
    // after the page opens on the « Dofight » tab, or that would take the « App » tab away again
    expect(src.indexOf("showAnchor();")).toBeGreaterThan(src.lastIndexOf('showTab("panel", true);'));
    expect(src).toMatch(/addEventListener\("hashchange", showAnchor\)/);
  });

  it("finds the blocks it names on the page", async () => {
    const { presentationHtml } = await import("../src/web/page");
    for (const lang of ["fr", "en"] as const) {
      const html = presentationHtml(lang);
      expect(html).toContain('id="ankama"');
      expect(html).toContain('id="features"');
    }
  });
});
