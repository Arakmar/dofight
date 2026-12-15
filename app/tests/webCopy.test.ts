import { describe, expect, it } from "vitest";
import { COPY, type Copy } from "../src/web/copy";
import { bannerHtml, presentationHtml } from "../src/web/page";

/** Every text of a copy, flattened. */
const texts = (c: unknown): string[] => (typeof c === "string" ? [c] : Array.isArray(c) ? c.flatMap(texts) : c && typeof c === "object" ? Object.values(c).flatMap(texts) : []);
/** A copy's shape: its keys, the length of its lists, without the words. */
const shape = (c: unknown): unknown => (typeof c === "string" ? "s" : Array.isArray(c) ? c.map(shape) : c && typeof c === "object" ? Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === "note" ? "?" : shape(v)])) : c);

describe("the web page's words (web/copy.ts)", () => {
  it("have the same parts in French and in English", () => {
    const strip = (c: Copy) => ({ ...c, ankama: { ...c.ankama, rules: { ...c.ankama.rules, note: undefined } } });
    expect(shape(strip(COPY.en))).toEqual(shape(strip(COPY.fr)));
    expect(COPY.fr.features.map((f) => f.shots.map((s) => s.id))).toEqual(COPY.en.features.map((f) => f.shots.map((s) => s.id)));
  });

  it("present six sections in the owner's order, two of them with the app only, eleven pictures", () => {
    expect(COPY.fr.features.map((f) => f.id)).toEqual(["follow", "badges", "songes", "spells", "trust", "look"]);
    expect(COPY.fr.features.filter((f) => f.app).map((f) => f.id)).toEqual(["follow", "songes"]);
    expect(COPY.fr.features.flatMap((f) => f.shots)).toHaveLength(11);
  });

  it("never say « automatisation », « automatiser » or « l'app », never « carte » for the list, « Songes » plural", () => {
    for (const lang of ["fr", "en"] as const) {
      for (const text of texts(COPY[lang])) {
        expect(text).not.toMatch(/automati[sz]|automation/i);
        expect(text).not.toMatch(/\bl'app\b/);
        expect(text).not.toMatch(/\bun Songe\b|\ba Dream\b/);
      }
    }
    expect(COPY.fr.features[0].text).not.toContain("carte");
  });

  it("title the Ankama block as the owner decided, and link the two texts", () => {
    expect(COPY.fr.ankama.title).toBe("Logiciels tiers : ce que disent les règles d'Ankama");
    expect(COPY.fr.ankama.rules.detail.cgu.href).toBe("https://www.dofus.com/fr/cgu");
    expect(COPY.fr.ankama.rules.detail.rules.href).toBe("https://www.dofus.com/fr/mmorpg/communaute/reglement");
  });
});

describe("the presentation (web/page.ts)", () => {
  for (const lang of ["fr", "en"] as const) {
    it(`puts Ankama's rules right after the fifth section, then the sixth, the install button and the notice (${lang})`, () => {
      const doc = new DOMParser().parseFromString(`<main>${presentationHtml(lang)}</main>`, "text/html");
      const order = [...doc.querySelectorAll(".feat, #ankama, .cta, .foot")].map((el) => el.id || el.className);
      expect(order).toEqual(["feat-follow", "feat-badges", "feat-songes", "feat-spells", "feat-trust", "ankama", "feat-look", "cta", "foot"]);
      expect(doc.querySelectorAll("#ankama .col")).toHaveLength(3);
      expect(doc.querySelectorAll(".tagapp")).toHaveLength(2);
      // a picture each, in the page's language, with what it shows (its placeholder's words if it fails to load)
      const shots = [...doc.querySelectorAll<HTMLElement>(".shot")];
      expect(shots.map((s) => s.dataset.shot)).toEqual(["follow-1", "follow-2", "follow-3", "badges", "songes-1", "songes-2", "spell", "reading", "look-1", "look-2", "look-3"]);
      expect(shots.every((s) => s.querySelector("img")!.getAttribute("src") === `shots/${lang}/${s.dataset.shot}.webp`)).toBe(true);
      expect(shots.every((s) => s.querySelector("figcaption")!.textContent!.length > 5)).toBe(true);
      expect(doc.querySelector<HTMLAnchorElement>(".cta a")!.getAttribute("href")).toBe(lang === "fr" ? "/#install" : "/en/#install");
      // Ankama's pages open in a new tab
      expect([...doc.querySelectorAll<HTMLAnchorElement>('#ankama a[href^="https://"]')].every((a) => a.target === "_blank" && a.rel === "noopener")).toBe(true);
    });
  }

  it("writes the French with the panel's typography, and the banner with its button", () => {
    expect(bannerHtml("fr")).toContain("Installe l’application pour que les monstres s’affichent tout seuls");
    expect(bannerHtml("fr")).toContain('href="/#install"');
    expect(bannerHtml("en")).toContain("Install the app and the monsters show up by themselves as you play.");
    expect(presentationHtml("fr")).toContain("Logiciels tiers : ce que disent les règles d’Ankama");
  });
});
