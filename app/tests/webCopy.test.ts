import { describe, expect, it } from "vitest";
import { COPY, type Copy } from "../src/web/copy";
import { ankamaHtml, featuresHtml, trustHtml } from "../src/web/page";
import { deskFootHtml, deskHeadHtml, deskInfoHtml } from "../src/web/deskHtml";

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

describe("the presentation's parts (web/page.ts)", () => {
  for (const lang of ["fr", "en"] as const) {
    it(`write the sections in the owner's order, the fifth alone, and Ankama's rules (${lang})`, () => {
      const doc = new DOMParser().parseFromString(`<main>${featuresHtml(lang, "/app/")}${trustHtml(lang, "/app/")}${ankamaHtml(lang)}</main>`, "text/html");
      const order = [...doc.querySelectorAll(".feat, #ankama")].map((el) => el.id);
      expect(order).toEqual(["feat-follow", "feat-badges", "feat-songes", "feat-spells", "feat-look", "feat-trust", "ankama"]);
      expect(doc.querySelectorAll("#ankama .col")).toHaveLength(3);
      expect(doc.querySelectorAll(".tagapp")).toHaveLength(2);
      // a picture each, in the page's language, with what it shows (its placeholder's words if it fails to load)
      const shots = [...doc.querySelectorAll<HTMLElement>(".shot")];
      expect(shots.map((s) => s.dataset.shot)).toEqual(["follow-1", "follow-2", "follow-3", "badges", "songes-1", "songes-2", "spell", "look-1", "look-2", "look-3", "reading"]);
      expect(shots.every((s) => s.querySelector("img")!.getAttribute("src") === `/app/shots/${lang}/${s.dataset.shot}.webp`)).toBe(true);
      expect(shots.every((s) => s.querySelector("figcaption")!.textContent!.length > 5)).toBe(true);
      // the fifth section sits in a column beside « Ce que Dofight lit »: not the whole width
      expect(doc.querySelector("#feat-trust")!.classList.contains("wide")).toBe(false);
      expect(doc.querySelector("#feat-look")!.classList.contains("wide")).toBe(true);
      // Ankama's pages open in a new tab; « what it reads » is on the same page
      expect([...doc.querySelectorAll<HTMLAnchorElement>('#ankama a[href^="https://"]')].every((a) => a.target === "_blank" && a.rel === "noopener")).toBe(true);
      expect(doc.querySelector('#ankama a[href="#reads"]')).not.toBeNull();
    });
  }

  it("writes the French with the panel's typography", () => {
    expect(ankamaHtml("fr")).toContain("Logiciels tiers\u202f: ce que disent les règles d’Ankama");
    expect(ankamaHtml("en")).toContain("Third-party software: what Ankama&#39;s rules say");
  });
});

describe("the page around the panel (web/deskHtml.ts)", () => {
  const parse = (html: string) => new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const plain = (t: string | null | undefined) => (t ?? "").replace(/’/g, "'").replace(/[\u202f\u00a0]/g, " ");

  it("has a header: the site's logo to the root, « Version web », the banner's sentence, the install button, Discord, Soutenir, FR/EN", () => {
    const fr = parse(deskHeadHtml("fr", "/app/assets/logo.png"));
    expect(fr.querySelector(".brand")!.getAttribute("href")).toBe("/");
    expect(fr.querySelector(".webtag")!.textContent).toBe("Version web");
    expect(plain(fr.querySelector(".line")!.textContent)).toBe("Installe l'application pour que les monstres s'affichent tout seuls pendant que tu joues.");
    expect(fr.querySelector(".install")!.getAttribute("href")).toBe("/#install");
    expect(plain(fr.querySelector(".install")!.textContent)).toBe("Installer l'application");
    expect([...fr.querySelectorAll(".tl")].map((a) => a.textContent)).toEqual(["Discord", "Soutenir"]);
    expect(fr.querySelector(".langs [aria-pressed=true]")!.getAttribute("data-lang")).toBe("fr");
    const en = parse(deskHeadHtml("en", "/app/assets/logo.png"));
    expect(en.querySelector(".brand")!.getAttribute("href")).toBe("/en/");
    expect(en.querySelector(".webtag")!.textContent).toBe("Web version");
    expect(en.querySelector(".line")!.textContent).toBe("Install the app and the monsters show up by themselves as you play.");
    expect(en.querySelector(".install")!.getAttribute("href")).toBe("/en/#install");
    expect([...en.querySelectorAll(".tl")].map((a) => a.textContent)).toEqual(["Discord", "Support"]);
    expect(en.querySelector(".langs [aria-pressed=true]")!.getAttribute("data-lang")).toBe("en");
  });

  it("gives a phone's « Dofight » tab the whole sentence, the button, four links to the presentation, Discord, Soutenir, FR/EN and the notice", () => {
    const fr = parse(deskInfoHtml("fr"));
    expect(plain(fr.querySelector(".say")!.textContent)).toBe("Ceci est la version web. Installe l'application pour que les monstres s'affichent tout seuls pendant que tu joues.");
    expect(fr.querySelector(".install")!.getAttribute("href")).toBe("/#install");
    expect(fr.querySelector(".sub")!.textContent).toBe("Gratuit · Windows et Mac · code public");
    expect([...fr.querySelectorAll(".go a")].map((a) => `${a.getAttribute("href")} ${plain(a.textContent)}`)).toEqual([
      "/#features Ce que fait Dofight",
      "/#reads Ce que Dofight lit",
      "/#ankama Ce que disent les règles d'Ankama",
      "/#faq Questions fréquentes",
    ]);
    expect(fr.querySelectorAll(".tl, .langs button")).toHaveLength(4);
    expect(fr.querySelectorAll(".pills .tl, .pills .langs")).toHaveLength(3); // side by side: never a block inside a paragraph
    expect(plain(fr.querySelector(".note")!.textContent)).toMatch(/^Dofight est un outil fait par des fans/);
    const en = parse(deskInfoHtml("en"));
    expect([...en.querySelectorAll(".go a")].map((a) => `${a.getAttribute("href")} ${a.textContent}`)).toEqual([
      "/en/#features What Dofight does",
      "/en/#reads What Dofight reads",
      "/en/#ankama What Ankama's rules say",
      "/en/#faq Frequently asked questions",
    ]);
  });

  it("puts a quiet line beside the panel: three links to the presentation and the notice", () => {
    for (const lang of ["fr", "en"] as const) {
      const doc = parse(deskFootHtml(lang));
      const root = lang === "en" ? "/en/" : "/";
      expect([...doc.querySelectorAll(".go a")].map((a) => a.getAttribute("href"))).toEqual([`${root}#features`, `${root}#ankama`, `${root}#faq`]);
      expect(doc.querySelector(".note")!.textContent!.length).toBeGreaterThan(40);
    }
  });

  it("never says « l'app » in a sentence: « App » is the phone tab's label only", () => {
    for (const lang of ["fr", "en"] as const) {
      for (const html of [deskHeadHtml(lang, "x.png"), deskInfoHtml(lang), deskFootHtml(lang)]) {
        const text = plain(parse(html).body.textContent);
        expect(text).not.toMatch(/\bl'app\b|\bApp\b/);
        expect(text).not.toMatch(/automati[sz]|automation/i);
      }
      expect(COPY[lang].tabs).toEqual(["Dofight", "App"]);
    }
  });
});
