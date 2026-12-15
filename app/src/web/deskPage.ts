/** The web page's entry (web.html): the desk, then the panel and the windows it has from the start, as frames. The
 * desk is in place before any frame loads, so their first events reach it. Around the panel: the banner, the
 * presentation of the installed app and Ankama's rules (page.ts), in the page's language; on a narrow screen, two
 * tabs instead of the banner. */
import { Desk, installDesk } from "./desk";
import { KEY } from "../settings";
import { pageLang } from "../site";
import { COPY } from "./copy";
import { bannerHtml, presentationHtml } from "./page";
import type { Lang } from "../i18n";

const base = import.meta.env.BASE_URL;
let lang: Lang = pageLang(localStorage, location.search, navigator);
const layer = document.getElementById("desk-windows")!;
// the sheets and the settings' example start in the page's language (site.ts pageLang reads it from « ?lang= »)
const page = (name: string) => `${base}${name}.html?lang=${lang}`;
const desk = installDesk(window, new Desk(window, layer, { peek: page("peek"), preview: page("preview") }));

/** The page's words in its language: the banner, the tabs, the presentation, the title and description. */
function showLang(): void {
  const c = COPY[lang];
  document.documentElement.lang = lang;
  document.title = c.title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", c.description);
  document.getElementById("desk-banner")!.innerHTML = bannerHtml(lang);
  const [panelTab, appTab] = document.querySelectorAll<HTMLElement>("#desk-tabs [role=tab]");
  panelTab.textContent = c.tabs[0];
  appTab.textContent = c.tabs[1];
  const content = document.getElementById("desk-content")!;
  const top = content.scrollTop;
  content.innerHTML = presentationHtml(lang);
  content.scrollTop = top;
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

/** A narrow screen's tab: the panel (« Dofight ») or the presentation (« App »). */
function showTab(tab: "panel" | "app"): void {
  document.body.dataset.tab = tab;
  document.querySelectorAll<HTMLElement>("#desk-tabs [role=tab]").forEach((el) => {
    const on = el.dataset.tab === tab;
    el.setAttribute("aria-selected", String(on));
    el.tabIndex = on ? 0 : -1;
  });
}
showTab("panel");
document.getElementById("desk-tabs")!.addEventListener("click", (e) => {
  const tab = (e.target as HTMLElement).closest<HTMLElement>("[role=tab]")?.dataset.tab;
  if (tab === "panel" || tab === "app") showTab(tab);
});

// the settings' « Voir ce qu'elle ajoute »: the presentation, in its tab on a narrow screen
desk.bus.listen("web:features", "desk", () => {
  showTab("app");
  document.getElementById("features")?.scrollIntoView({ block: "start" });
});

// the windows the installed app makes at its start (tauri.conf.json), at their size there, hidden
desk.addWindow("preview", page("preview"), { width: 320, height: 900 });
desk.addWindow("peek", page("peek"), { width: 320, height: 200 });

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
document.getElementById("desk-panel-slot")!.replaceWith(panel);
desk.setPanel(panel);
