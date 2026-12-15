/** The web page around the panel, as HTML in its language (copy.ts): the banner, the two tabs of a narrow screen,
 * and the presentation of the installed app with Ankama's rules after its fifth section. */
import { frenchSpaces, getLang, setLang, type Lang } from "../i18n";
import { esc } from "../render/html";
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
function shots(f: Feature, lang: Lang): string {
  const many = f.shots.length > 1;
  const one = f.shots
    .map((s, i) => {
      const { width, height } = shotSize(s.id);
      const src = esc(shotPath(lang, s.id));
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

function feature(f: Feature, c: Copy, lang: Lang): string {
  const tag = f.app ? ` <span class="tagapp">${txt(c.appTag)}</span>` : "";
  return `<article class="feat${f.wide ? " wide" : ""}" id="feat-${esc(f.id)}">${shots(f, lang)}<div class="ft"><h3>${txt(f.title)}${tag}</h3><p>${txt(f.text)}</p></div></article>`;
}

function ankama(c: Copy): string {
  const a = c.ankama;
  const d = a.rules.detail;
  const rules = `<div class="col"><h3>${txt(a.rules.title)}${a.rules.note ? ` <span class="note">${txt(a.rules.note)}</span>` : ""}</h3><ul>${a.rules.items.map((i) => `<li>${txt(i)}</li>`).join("")}</ul><p>${txt(a.rules.none)}</p><p class="src">${txt(d.before)}${link(d.cgu)}${txt(d.between)}${link(d.rules)}${txt(d.after)}</p></div>`;
  const does = `<div class="col"><h3>${txt(a.does.title)}</h3><p>${txt(a.does.text)} ${link(a.does.link)}</p><h3 class="second">${txt(a.view.title)}</h3>${a.view.paras.map((p) => `<p>${txt(p)}</p>`).join("")}</div>`;
  const choose = `<div class="col"><h3>${txt(a.choose.title)}</h3><table>${a.choose.rows.map(([th, td]) => `<tr><th scope="row">${txt(th)}</th><td>${txt(td)}</td></tr>`).join("")}</table></div>`;
  return `<section class="ankama" id="ankama" aria-labelledby="ankama-title"><h2 id="ankama-title">${txt(a.title)}</h2><p class="lead">${txt(a.lead)}</p><div class="cols">${rules}${does}${choose}</div></section>`;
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
      `<div class="feats">${first.map((f) => feature(f, c, lang)).join("")}</div></section>` +
      ankama(c) +
      `<section class="present more"><div class="feats">${last.map((f) => feature(f, c, lang)).join("")}</div>` +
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
