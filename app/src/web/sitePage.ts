/** The presentation at the site's root (/ in French, /en/ in English), written at build time as one plain HTML file per
 * language (vite.web.config.ts, `pnpm build:web` → dist-site/). Its parts: the head a search engine and a link's
 * preview read, the header, then the long texts of app/site/<lang>/ (hero, « Ce que Dofight lit », installation,
 * questions, foot) around the six sections and Ankama's rules, which page.ts writes from copy.ts. The order is the
 * owner's (2026-12-15): what Dofight does, then trust (the fifth section beside « Ce que Dofight lit », then Ankama's
 * rules), then installing and the questions. No game data, no code of the web page: the pictures only, from /app/shots/. */
import { frenchSpaces, getLang, setLang, type Lang } from "../i18n";
import { esc } from "./esc";
import { startLang } from "../site";
import { KEY } from "../settings";
import { COPY } from "./copy";
import { ankamaHtml, featuresHtml, trustHtml } from "./page";

export const SITE = "https://dofight.github.io";
/** Each language's address: a page each, so that a search engine and a link's preview get the text in the HTML. */
export const PAGES: Record<Lang, string> = { fr: "/", en: "/en/" };
/** The page at /app/, in a language (the English one keeps « ?lang=en », as its shared links do). */
export const appLink = (lang: Lang) => (lang === "en" ? "/app/?lang=en" : "/app/");
/** Where the pictures are, from the root: the web page's build, which makes them at each release. */
export const SHOTS_BASE = "/app/";
/** The Search Console's proof that the site is the owner's. */
export const SEARCH_CONSOLE = "2zyhJK7FzVzOcl51zQkoh4fyFUQJCYZ-jEqQzTPVTx8";
export const DISCORD = "https://discord.gg/G8G4cyvpx6";
export const KOFI = "https://ko-fi.com/dofight";

/** The long texts of a page, from app/site/<lang>/ (HTML, in the page's language), and the page's style. */
export interface SiteParts {
  css: string;
  hero: string;
  also: string;
  reads: string;
  install: string;
  faq: string;
  foot: string;
}
export const PART_NAMES = ["hero", "also", "reads", "install", "faq", "foot"] as const;

export const DISCORD_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>`;
export const HEART_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;

/** Each language's name, in itself: what a screen reader says for FR and EN. */
const LANG_NAMES: Record<Lang, string> = { fr: "Français", en: "English" };

/** The FR/EN switch, the same on both pages of the site; `here`: the page's language, pressed. */
export const langsHtml = (here: Lang) =>
  `<div class="langs" role="group" aria-label="Langue / Language">${(["fr", "en"] as const).map((l) => `<button type="button" data-lang="${l}" lang="${l}" aria-label="${LANG_NAMES[l]}" aria-pressed="${l === here}">${l.toUpperCase()}</button>`).join("")}</div>`;

/** Discord and Soutenir as the header's pills (their labels hide on a narrow screen, the icons stay). */
export const pillsHtml = (lang: Lang) =>
  `<a class="tl tl-discord" href="${DISCORD}" title="Discord" aria-label="Discord">${DISCORD_SVG}<span>Discord</span></a>` +
  `<a class="tl tl-support" href="${KOFI}" aria-label="${esc(COPY[lang].support)}"><span class="tl-ic">${HEART_SVG}</span><span>${esc(COPY[lang].support)}</span></a>`;

/** What a search engine and a link's preview read (build.py's head until 2026-12-15, moved as it was). */
function head(lang: Lang): string {
  const s = COPY[lang].site;
  const other: Lang = lang === "fr" ? "en" : "fr";
  const url = (l: Lang) => SITE + PAGES[l];
  const app = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Dofight",
    description: s.description,
    url: url(lang),
    image: `${SITE}/images/og.jpg`,
    applicationCategory: "GameApplication",
    operatingSystem: "Windows 10, Windows 11, macOS 14 or later",
    downloadUrl: "https://github.com/dofight/dofight/releases/latest",
    license: "https://github.com/dofight/dofight/blob/main/LICENSE",
    inLanguage: ["fr", "en"],
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    sameAs: ["https://github.com/dofight/dofight", DISCORD],
  };
  return [
    `<title>${esc(s.title)}</title>`,
    `<meta name="description" content="${esc(s.description)}">`,
    `<link rel="canonical" href="${url(lang)}">`,
    `<link rel="alternate" hreflang="fr" href="${url("fr")}">`,
    `<link rel="alternate" hreflang="en" href="${url("en")}">`,
    `<link rel="alternate" hreflang="x-default" href="${url("fr")}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Dofight">',
    `<meta property="og:title" content="${esc(s.title)}">`,
    `<meta property="og:description" content="${esc(s.description)}">`,
    `<meta property="og:url" content="${url(lang)}">`,
    `<meta property="og:locale" content="${s.locale}">`,
    `<meta property="og:locale:alternate" content="${COPY[other].site.locale}">`,
    `<meta property="og:image" content="${SITE}/images/og.jpg">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(s.imageAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="theme-color" content="#30343a">',
    `<meta name="google-site-verification" content="${SEARCH_CONSOLE}">`,
    `<script type="application/ld+json">${JSON.stringify(app).replace(/</g, "\\u003c")}</script>`,
    '<link rel="icon" href="/images/favicon.png">',
  ].join("\n");
}

/** Run first, before the page shows: the page of the visitor's language. One order for the whole site, the web page's
 * own (site.ts `startLang`, the same function, written into the page): the player's choice saved in the settings the
 * web page keeps (FR/EN on either page, or the app's settings), else what the link says (/en/, an old « /?lang=en »),
 * else the browser's first French or English language, else French. A robot is never moved from / to /en/, so / stays
 * the French page in search results. The site's own key until 2026-12 (« lang ») is copied once into those settings. */
export function langScript(): string {
  return `(function () {
  var startLang = (${startLang.toString()});
  var KEY = ${JSON.stringify(KEY)}, here = document.documentElement.lang, pages = ${JSON.stringify(PAGES)};
  var store = null, saved = null;
  try { store = window.localStorage; saved = store.getItem(KEY); } catch (e) {}
  try {
    var old = store && store.getItem("lang"), s = JSON.parse(saved || "{}") || {};
    if ((old === "fr" || old === "en") && s.lang !== "fr" && s.lang !== "en") { s.lang = old; saved = JSON.stringify(s); store.setItem(KEY, saved); }
  } catch (e) {}
  var robot = /bot|crawl|spider|slurp|preview|facebookexternalhit|discord/i.test(navigator.userAgent);
  var langs = robot ? [] : navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "fr"];
  var lang = startLang(saved, here === "en" ? "?lang=en" : location.search, langs);
  if (lang !== here && pages[lang]) location.replace(pages[lang] + location.hash);
  window.dofightLang = function (l) {
    try { var s = JSON.parse(store.getItem(KEY) || "{}") || {}; s.lang = l; store.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    if (l !== here && pages[l]) location.replace(pages[l] + location.hash);
  };
})();`;
}

/** A picture that does not load (a local build without them): a section's turns into its placeholder, which says
 * what it would show; the hero's leaves the backdrop alone. « error » does not bubble: caught on its way down. */
const PICTURE_SCRIPT = `document.addEventListener("error", function (e) {
  var t = e.target;
  if (!t || t.tagName !== "IMG") return;
  var f = t.closest("figure.shot");
  if (f && !f.classList.contains("ph")) {
    f.classList.add("ph");
    var a = t.closest("a"); if (a) a.remove();
    var c = f.querySelector("figcaption"); if (c) c.removeAttribute("hidden");
  } else if (t.closest(".scene")) t.classList.add("gone");
}, true);`;

/** At the end of the page: FR/EN, and a question named by the address (/#faq-allowed) opened. */
const END_SCRIPT = `(function () {
  document.querySelectorAll(".langs button").forEach(function (b) {
    b.addEventListener("click", function () { window.dofightLang(b.dataset.lang); });
  });
  function openFromHash() {
    var id = location.hash.slice(1);
    if (!/^faq-[a-z]+$/.test(id)) return;
    var d = document.getElementById(id);
    if (d) { d.open = true; d.scrollIntoView(); }
  }
  addEventListener("hashchange", openFromHash);
  openFromHash();
})();`;

function header(lang: Lang): string {
  const n = COPY[lang].site.nav;
  const txt = (s: string) => esc(lang === "fr" ? frenchHtml(s) : s); // escaped after: « ' » becomes an entity
  const nav = ([["features", n.features], ["reads", n.reads], ["ankama", n.ankama], ["install", n.install], ["faq", n.faq]] as const)
    .map(([id, label]) => `<a href="#${id}">${txt(label)}</a>`)
    .join("");
  return (
    `<header class="top"><div class="wrap">` +
    `<a class="brand" href="#top"><img src="/images/logo.png" alt="" width="32" height="32">Dofight</a>` +
    `<nav aria-label="Sections">${nav}</nav>` +
    `<div class="toplinks"><a class="tl tl-web" href="${appLink(lang)}">${txt(COPY[lang].site.webVersion)}</a>${pillsHtml(lang)}</div>` +
    langsHtml(lang) +
    `</div></header>`
  );
}

/** Elements whose text is not prose: left as written. */
const VERBATIM = /^<(\/?)(code|kbd|pre|script|style|svg)\b/i;

/** The French typography of the panel (i18n.ts frenchSpaces: narrow no-break spaces before « : ; ! ? » and inside
 * « », the curly apostrophe) on the text of `html`, never on its tags, attributes, code or scripts. */
export function frenchHtml(html: string): string {
  const before = getLang();
  setLang("fr");
  try {
    let verbatim = 0;
    return html
      .split(/(<[^>]*>)/)
      .map((piece) => {
        if (!piece.startsWith("<")) return verbatim ? piece : frenchSpaces(piece);
        const m = VERBATIM.exec(piece);
        if (m && !piece.endsWith("/>")) verbatim = Math.max(0, verbatim + (m[1] ? -1 : 1));
        return piece;
      })
      .join("");
  } finally {
    setLang(before);
  }
}

/** The whole page of a language. */
export function sitePage(lang: Lang, parts: SiteParts): string {
  const wrap = (inner: string) => `<div class="wrap">${inner}</div>`;
  const text = (html: string) => (lang === "fr" ? frenchHtml(html) : html);
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>${langScript()}</script>
${head(lang)}
<style>${parts.css.trim()}</style>
<script>${PICTURE_SCRIPT}</script>
</head>
<body>
${text(`${header(lang)}
<main id="top">
<section class="hero">${wrap(parts.hero.trim())}</section>
<section id="features" aria-labelledby="features-title">${wrap(featuresHtml(lang, SHOTS_BASE) + parts.also.trim())}</section>
<section class="trust">${wrap(`${trustHtml(lang, SHOTS_BASE)}<div id="reads" role="region" aria-labelledby="reads-title">${parts.reads.trim()}</div>`)}</section>
${ankamaHtml(lang, wrap)}
<section id="install">${wrap(parts.install.trim())}</section>
<section id="faq">${wrap(parts.faq.trim())}</section>
</main>
<footer>${wrap(parts.foot.trim())}</footer>`)}
<script>${END_SCRIPT}</script>
</body>
</html>
`;
}
