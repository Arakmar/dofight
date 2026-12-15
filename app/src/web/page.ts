/** The presentation's parts, as HTML in a language (copy.ts): the six sections with their pictures and Ankama's rules.
 * Pure functions from the copy to a string: the site's build runs them (web/sitePage.ts, the root's two pages), and
 * the page around the panel (deskPage.ts) its banner. */
import { frenchSpaces, getLang, setLang, type Lang } from "../i18n";
import { esc } from "./esc";
import { COPY, type Copy, type Feature, type Link } from "./copy";
import { shotPath, shotSize } from "./shots";

/** A text of the page, escaped, with the French typography of the panel (i18n.ts frenchSpaces). */
const txt = (s: string) => esc(frenchSpaces(s));
const link = (l: Link, cls = "") => {
  const out = /^https?:/.test(l.href);
  return `<a${cls ? ` class="${cls}"` : ""} href="${esc(l.href)}"${out ? ' target="_blank" rel="noopener"' : ""}>${txt(l.text)}</a>`;
};

/** A section's pictures, generated at each release (e2e/shots.spec.ts), each a link to itself at its full size. A
 * build without them (a local one, `pnpm dev:web`) shows a placeholder that says what the picture shows: the page
 * turns a picture that fails to load into it (deskPage.ts). */
function shots(f: Feature, lang: Lang, base: string): string {
  const many = f.shots.length > 1;
  const one = f.shots
    .map((s, i) => {
      const { width, height } = shotSize(s.id);
      const src = esc(base + shotPath(lang, s.id));
      const n = many ? `<b class="n" aria-hidden="true">${i + 1}</b>` : "";
      return `<figure class="shot" data-shot="${esc(s.id)}"><a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${txt(s.alt)}" width="${width}" height="${height}" loading="lazy" decoding="async"></a>${n}<figcaption hidden>${txt(s.alt)}</figcaption></figure>`;
    })
    .join("");
  return `<div class="shots">${one}</div>`;
}

/** A picture that did not load (a build without them): its placeholder, which says what it would show. */
export function pictureMissing(img: HTMLImageElement): void {
  const figure = img.closest<HTMLElement>("figure.shot");
  if (!figure || figure.classList.contains("ph")) return;
  figure.classList.add("ph");
  img.closest("a")?.remove();
  figure.querySelector("figcaption")?.removeAttribute("hidden");
}

function feature(f: Feature, c: Copy, lang: Lang, base: string, wide = !!f.wide): string {
  const tag = f.app ? ` <span class="tagapp">${txt(c.appTag)}</span>` : "";
  return `<article class="feat${wide ? " wide" : ""}" id="feat-${esc(f.id)}">${shots(f, lang, base)}<div class="ft"><h3>${txt(f.title)}${tag}</h3><p>${txt(f.text)}</p></div></article>`;
}

function ankama(c: Copy, wrap = (inner: string) => inner): string {
  const a = c.ankama;
  const d = a.rules.detail;
  const rules = `<div class="col"><h3>${txt(a.rules.title)}${a.rules.note ? ` <span class="note">${txt(a.rules.note)}</span>` : ""}</h3><ul>${a.rules.items.map((i) => `<li>${txt(i)}</li>`).join("")}</ul><p>${txt(a.rules.none)}</p><p class="src">${txt(d.before)}${link(d.cgu)}${txt(d.between)}${link(d.rules)}${txt(d.after)}</p></div>`;
  const does = `<div class="col"><h3>${txt(a.does.title)}</h3><p>${txt(a.does.text)} ${link(a.does.link)}</p><h3 class="second">${txt(a.view.title)}</h3>${a.view.paras.map((p) => `<p>${txt(p)}</p>`).join("")}</div>`;
  const choose = `<div class="col"><h3>${txt(a.choose.title)}</h3><table>${a.choose.rows.map(([th, td]) => `<tr><th scope="row">${txt(th)}</th><td>${txt(td)}</td></tr>`).join("")}</table></div>`;
  return `<section class="ankama" id="ankama" aria-labelledby="ankama-title">${wrap(`<h2 id="ankama-title">${txt(a.title)}</h2><p class="lead">${txt(a.lead)}</p><div class="cols">${rules}${does}${choose}</div>`)}</section>`;
}

/** `make` with the French typography of `lang` (frenchSpaces reads the interface's language). */
function inLang<T>(lang: Lang, make: () => T): T {
  const before = getLang();
  setLang(lang);
  try {
    return make();
  } finally {
    setLang(before);
  }
}

/** The sections the presentation shows together under « Ce que fait Dofight »: all but the fifth (owner, 2026-12-15). */
export const TOGETHER = ["follow", "badges", "songes", "spells", "look"];

/** The head of « Ce que fait Dofight » (its kicker, title and lead), then its sections; `base`: where the pictures are
 * (« /app/ » from the root). */
export function featuresHtml(lang: Lang, base: string): string {
  return inLang(lang, () => {
    const c = COPY[lang];
    const sections = TOGETHER.map((id) => c.features.find((f) => f.id === id)!);
    return `<p class="kicker">${txt(c.kicker)}</p><h2 id="features-title">${txt(c.heading)}</h2><p class="lead">${txt(c.lead)}</p><div class="feats">${sections.map((f) => feature(f, c, lang, base)).join("")}</div>`;
  });
}

/** The fifth section, « Gratuit, code public, rien n'est envoyé », alone (beside « Ce que Dofight lit »). */
export function trustHtml(lang: Lang, base: string): string {
  return inLang(lang, () => {
    const c = COPY[lang];
    return feature(c.features.find((f) => f.id === "trust")!, c, lang, base, false);
  });
}

/** Ankama's rules (`#ankama`), each part of it inside `wrap` (the root's page width). */
export function ankamaHtml(lang: Lang, wrap?: (inner: string) => string): string {
  return inLang(lang, () => ankama(COPY[lang], wrap));
}

/** The presentation (« Ce que fait Dofight », `#features`), Ankama's rules (`#ankama`) after the fifth section, the
 * sixth, the install button and the fan-tool notice. */
export function presentationHtml(lang: Lang): string {
  const before = getLang();
  setLang(lang);
  try {
    const c = COPY[lang];
    const [first, last] = [c.features.slice(0, 5), c.features.slice(5)];
    return (
      `<section class="present" id="features" aria-labelledby="features-title"><p class="kicker">${txt(c.kicker)}</p><h2 id="features-title">${txt(c.heading)}</h2><p class="lead">${txt(c.lead)}</p>` +
      `<div class="feats">${first.map((f) => feature(f, c, lang, "")).join("")}</div></section>` +
      ankama(c) +
      `<section class="present more"><div class="feats">${last.map((f) => feature(f, c, lang, "")).join("")}</div>` +
      `<p class="cta">${link(c.install, "btn")}<span class="sub">${txt(c.installNote)}</span></p></section>` +
      `<footer class="foot">${txt(c.foot)}</footer>`
    );
  } finally {
    setLang(before);
  }
}

/** The banner's inside (wide screens only). */
export function bannerHtml(lang: Lang): string {
  const before = getLang();
  setLang(lang);
  try {
    const c = COPY[lang];
    return `<span>${txt(c.banner)}</span>${link(c.install, "install")}`;
  } finally {
    setLang(before);
  }
}
