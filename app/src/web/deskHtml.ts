/** The page at /app/ around the panel, as HTML in its language (copy.ts; owner, 2026-12-15). On a wide screen: one
 * header bar (the site's logo, « Version web », the banner's sentence, « Installer l'application », Discord, Soutenir,
 * FR/EN) and a quiet line under the place where the sheets sit. On a phone: no header, two tabs; « App » is the panel
 * (the page opens on it), « Dofight » a short page with what the header says, laid out for a thumb. Every link to the
 * presentation goes to the root's page of the same language. */
import { frenchSpaces, getLang, setLang, type Lang } from "../i18n";
import { COPY } from "./copy";
import { esc } from "./esc";
import { PAGES, langsHtml, pillsHtml } from "./sitePage";

/** A text of the page, escaped, with the French typography of the panel. */
const txt = (s: string) => esc(frenchSpaces(s));

function inLang(lang: Lang, make: () => string): string {
  const before = getLang();
  setLang(lang);
  try {
    return make();
  } finally {
    setLang(before);
  }
}

/** A part of the presentation, on the root's page of `lang` (`features`, `reads`, `ankama`, `faq`, `install`). */
export const rootLink = (lang: Lang, id?: string) => PAGES[lang] + (id ? `#${id}` : "");

/** The parts of the presentation the page links to, in the presentation's order. */
function goTo(lang: Lang, ids: (keyof (typeof COPY)["fr"]["goTo"])[]): string {
  return ids.map((id) => `<a href="${rootLink(lang, id)}">${txt(COPY[lang].goTo[id])}</a>`).join('<span aria-hidden="true"> · </span>');
}

/** The header of a wide screen. `logo`: the site's logo, as the build names it. */
export function deskHeadHtml(lang: Lang, logo: string): string {
  return inLang(lang, () => {
    const c = COPY[lang];
    return (
      `<a class="brand" href="${rootLink(lang)}"><img src="${esc(logo)}" alt="" width="28" height="28">Dofight</a>` +
      `<span class="webtag">${txt(c.webTag)}</span>` +
      `<span class="line">${txt(c.headerLine)}</span>` +
      `<span class="right"><a class="install" href="${esc(c.install.href)}">${txt(c.install.text)}</a>${pillsHtml(lang)}${langsHtml(lang)}</span>`
    );
  });
}

/** The « Dofight » tab of a phone: the banner's sentence, the install button, four links to the presentation,
 * Discord, Soutenir, FR/EN and the fan-tool notice. */
export function deskInfoHtml(lang: Lang): string {
  return inLang(lang, () => {
    const c = COPY[lang];
    return (
      `<p class="say">${txt(c.banner)}</p>` +
      `<p class="cta"><a class="install" href="${esc(c.install.href)}">${txt(c.install.text)}</a><span class="sub">${txt(c.installNote)}</span></p>` +
      `<nav class="go" aria-label="Dofight">${["features", "reads", "ankama", "faq"].map((id) => `<a href="${rootLink(lang, id)}">${txt(c.goTo[id as "faq"])}</a>`).join("")}</nav>` +
      `<div class="pills">${pillsHtml(lang)}${langsHtml(lang)}</div>` +
      `<p class="note">${txt(c.foot)}</p>`
    );
  });
}

/** The line under the sheets' place on a wide screen: three links to the presentation and the fan-tool notice. */
export function deskFootHtml(lang: Lang): string {
  return inLang(lang, () => `<p class="go">${goTo(lang, ["features", "ankama", "faq"])}</p><p class="note">${txt(COPY[lang].foot)}</p>`);
}
