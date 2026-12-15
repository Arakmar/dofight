/** The web page's entry (web.html): the desk, then the panel and the windows it has from the start, as frames. The
 * desk is in place before any frame loads, so their first events reach it. Around the panel (deskHtml.ts, in the
 * page's language): the header of a wide screen and the quiet line beside the panel; on a narrow screen, two tabs,
 * « Dofight » (a short page) and « App » (the panel, where the page opens). The presentation is the root's page
 * (owner, 2026-12-15); an old link to one of its parts never gets here (vite.web.config.ts, site.ts
 * presentationTarget). */
import { Desk, installDesk } from "./desk";
import { BackStack, type Layer } from "./back";
import { KEY } from "../settings";
import { pageLang, withoutPlace } from "../site";
import { COPY } from "./copy";
import { deskFootHtml, deskHeadHtml, deskInfoHtml, rootLink } from "./deskHtml";
import type { Lang } from "../i18n";
import logo from "../assets/icon-app.png";

const base = import.meta.env.BASE_URL;
let lang: Lang = pageLang(localStorage, location.search, navigator);
const layer = document.getElementById("desk-windows")!;
// the sheets and the settings' example start in the page's language (site.ts pageLang reads it from « ?lang= »)
const page = (name: string) => `${base}${name}.html?lang=${lang}`;
const desk = installDesk(window, new Desk(window, layer, { peek: page("peek"), preview: page("preview") }));
desk.titleOf = (label) => (label === "preview" ? COPY[lang].frames.example : label.startsWith("peek") ? COPY[lang].frames.sheet : "Dofight");

/** The page's words in its language: the header, the tabs, the « Dofight » tab, the line beside the panel, the title,
 * the description and the canonical address (the English page's is « ?lang=en »). */
function showLang(): void {
  const c = COPY[lang];
  document.documentElement.lang = lang;
  document.title = c.title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", c.description);
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", `https://dofight.github.io/app/${lang === "en" ? "?lang=en" : ""}`);
  document.getElementById("desk-head")!.innerHTML = deskHeadHtml(lang, logo);
  const [infoTab, panelTab] = document.querySelectorAll<HTMLElement>("#desk-tabs [role=tab]");
  infoTab.textContent = c.tabs[0];
  panelTab.textContent = c.tabs[1];
  document.getElementById("desk-info")!.innerHTML = deskInfoHtml(lang);
  document.getElementById("desk-foot")!.innerHTML = deskFootHtml(lang);
  desk.retitle();
}
showLang();
// the language changed in the panel's settings (they are saved in the storage every frame shares)
window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  const next = pageLang(localStorage, location.search, navigator);
  if (next === lang) return;
  lang = next;
  showLang();
});

/** FR/EN (the header, the « Dofight » tab): the same saved choice as the panel's settings and the presentation's
 * switch, then the page again in that language, at the same place (its address keeps it). The panel's page reads
 * its language once, at its start: a reload is what makes every frame follow. */
function chooseLang(next: Lang): void {
  if (next === lang) return;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown> | null;
    localStorage.setItem(KEY, JSON.stringify({ ...(saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}), lang: next }));
  } catch {
    /* no storage: the address says it */
  }
  const url = new URL(location.href);
  if (next === "en") url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  location.replace(url.href);
}
document.addEventListener("click", (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>(".langs button[data-lang]");
  const next = button?.dataset.lang;
  if (next === "fr" || next === "en") chooseLang(next);
});

const narrow = () => desk.layout.narrow();
const tabs = () => [...document.querySelectorAll<HTMLElement>("#desk-tabs [role=tab]")];

type Tab = "info" | "panel";
/** A narrow screen's tab: the short page (« Dofight ») or the panel (« App », where the page opens). The « Dofight »
 * tab is a step the Back button takes away; the sheets over the panel close as it shows. `byBack`: Back asked. */
function showTab(tab: Tab, byBack = false): void {
  if (document.body.dataset.tab === tab) return;
  document.body.dataset.tab = tab;
  for (const el of tabs()) {
    const on = el.dataset.tab === tab;
    el.setAttribute("aria-selected", String(on));
    el.tabIndex = on ? 0 : -1;
  }
  if (!narrow()) return;
  if (tab === "info") {
    for (const label of desk.shownSheets()) desk.closeSheet(label);
    back.opened("tab");
  } else if (!byBack) back.closed("tab");
}
document.getElementById("desk-tabs")!.addEventListener("click", (e) => {
  const tab = (e.target as HTMLElement).closest<HTMLElement>("[role=tab]")?.dataset.tab;
  if (tab === "panel" || tab === "info") showTab(tab);
});
// the keyboard on the tabs, as a tab list is used: the arrows, Home and End move to a tab and show it
document.getElementById("desk-tabs")!.addEventListener("keydown", (e) => {
  const all = tabs();
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  const to = e.key === "ArrowRight" ? (at + 1) % all.length : e.key === "ArrowLeft" ? (at + all.length - 1) % all.length : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
  if (to < 0) return;
  e.preventDefault();
  all[to].focus();
  showTab(all[to].dataset.tab as Tab);
});
/** The tabs' panels are the panel and the short page on a narrow screen only (the tabs are hidden otherwise). */
function markTabPanels(): void {
  for (const id of ["desk-panel", "desk-content"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (narrow()) {
      el.setAttribute("role", "tabpanel");
      el.setAttribute("aria-labelledby", id === "desk-panel" ? "desk-tab-panel" : "desk-tab-info");
    } else {
      el.removeAttribute("aria-labelledby");
      el.removeAttribute("role");
    }
  }
}
window.addEventListener("resize", markTabPanels);

/* ---------- the Back button (back.ts): a sheet, the « Dofight » tab, then the place shown ---------- */

/** The page's address as the panel last wrote it (main.ts showAddress): what an entry Back reaches shows again. */
let address = location.pathname + location.search + location.hash;
const back = new BackStack(history, (layer: Layer) => {
  if (layer === "place") {
    address = withoutPlace(address);
    desk.bus.emit("web:leave");
  } else if (layer === "tab") showTab("panel", true);
  else desk.closeSheet(layer.slice("sheet:".length));
});
window.addEventListener("popstate", (e) => {
  back.popped(e.state);
  history.replaceState(history.state, "", address);
});
desk.bus.listen("web:address", "desk", (json) => {
  const said = JSON.parse(json ?? "{}") as { address?: string; place?: boolean };
  if (!said.address) return;
  address = said.address;
  if (said.place && !back.isOpen("place")) {
    // the entry under the place's has the page without it: Back leaves the place, then the page
    history.replaceState(history.state, "", withoutPlace(address));
    back.opened("place", address);
  } else if (!said.place && back.isOpen("place")) back.closed("place");
});

// a sheet pinned (over the panel on a narrow screen, beside it otherwise) is a step Back takes away. A sheet replaced
// by another (a second spell clicked) is hidden then shown again: its step stays unless it stays hidden.
const SHEET_GONE_MS = 400;
const gone = new Map<string, number>();
const scrim = document.getElementById("desk-scrim")!;
desk.onSheets((shown) => {
  scrim.hidden = !(narrow() && shown.length);
  for (const label of shown) {
    window.clearTimeout(gone.get(label));
    gone.delete(label);
    back.opened(`sheet:${label}`);
  }
  for (const layer of back.layers()) {
    if (!layer.startsWith("sheet:")) continue;
    const label = layer.slice("sheet:".length);
    if (shown.includes(label) || gone.has(label)) continue;
    gone.set(label, window.setTimeout(() => {
      gone.delete(label);
      if (!desk.shownSheets().includes(label)) back.closed(layer);
    }, SHEET_GONE_MS));
  }
});
// the layer under a sheet over the panel: a tap there closes it, as its ✕ does
scrim.addEventListener("click", () => {
  const top = desk.shownSheets().pop();
  if (top) desk.closeSheet(top);
});
// Escape on the page itself (the header, the tabs) closes the last sheet opened; the panel and the sheets
// handle their own (main.ts, frame.ts)
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const top = desk.shownSheets().pop();
  if (top) desk.closeSheet(top);
});

showTab("panel", true);

// the settings' « Voir ce qu'elle ajoute »: the presentation's sections, on the root's page of the same language
desk.bus.listen("web:features", "desk", () => location.assign(rootLink(lang, "features")));

// the windows the installed app makes at its start (tauri.conf.json), at their size there, hidden; their pages load
// once the panel's has (nothing is shown in them before its data is in, which they would slow on a slow network)
desk.addWindow("preview", page("preview"), { width: 320, height: 900 }, true);
desk.addWindow("peek", page("peek"), { width: 320, height: 200 }, true);

// the pointer over the page itself, between the frames (a sheet being dragged follows it here too)
document.addEventListener("pointermove", (e) => desk.pointerMoved(e.clientX, e.clientY, e.screenX, e.screenY, e.buttons));
document.addEventListener("pointerup", () => desk.pointerReleased());

// the panel last: its page starts the app, which asks for the other windows at once; it gets the page's link
// (a place, a language)
const panel = document.createElement("iframe");
panel.id = "desk-panel";
panel.name = "panel";
panel.title = "Dofight";
panel.src = `${base}panel.html${location.search}`;
panel.addEventListener("load", () => desk.startFrames(), { once: true });
document.getElementById("desk-panel-slot")!.replaceWith(panel);
desk.setPanel(panel);
markTabPanels();
