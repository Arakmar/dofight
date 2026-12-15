/** The web page's entry (web.html): the desk, then the panel and the windows it has from the start, as frames. The
 * desk is in place before any frame loads, so their first events reach it. */
import { Desk, installDesk } from "./desk";

const base = import.meta.env.BASE_URL;
const layer = document.getElementById("desk-windows")!;
const desk = installDesk(window, new Desk(window, layer, { peek: `${base}peek.html`, preview: `${base}preview.html` }));

// the windows the installed app makes at its start (tauri.conf.json), at their size there, hidden
desk.addWindow("preview", `${base}preview.html`, { width: 320, height: 900 });
desk.addWindow("peek", `${base}peek.html`, { width: 320, height: 200 });

// the pointer over the page itself, between the frames (a sheet being dragged follows it here too)
document.addEventListener("pointermove", (e) => desk.pointerMoved(e.clientX, e.clientY, e.screenX, e.screenY, e.buttons));
document.addEventListener("pointerup", () => desk.pointerReleased());

// the panel last: its page starts the app, which asks for the other windows at once
const panel = document.createElement("iframe");
panel.id = "desk-panel";
panel.name = "panel";
panel.title = "Dofight";
panel.src = `${base}panel.html${location.search}`;
document.getElementById("desk-panel-slot")!.replaceWith(panel);
desk.setPanel(panel);
