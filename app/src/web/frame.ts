/** This page as one of the desk's frames (desk.ts): its label and its desk. Imported by every shim module. */
import { findDesk, isSheet, type Desk } from "./desk";

/** The window's label, as Tauri names it: the desk names each frame after its window (« peek », « preview »…); the
 * panel's page, or a page opened alone, is « panel ». */
export const frameLabel = (): string => window.name || "panel";

let desk: Desk | null = null;

/** A sheet over the panel of a narrow screen (desk.ts) fills the layer's width whatever width the panel asked for
 * (a spell's sheet is wider than a phone), so it is measured at the width it is shown at. */
const LAYER_STYLE = "html[data-desk-layer] #peek{width:auto!important;max-width:100%}";

export function deskOf(): Desk {
  if (desk) return desk;
  desk = findDesk(window);
  const label = frameLabel();
  // the frame reloaded or closed: its listeners go with it
  if (window.parent !== window) window.addEventListener("pagehide", () => desk?.bus.drop(label));
  // where the pointer is, in the desk's page (cursorPosition), and a dragged sheet that follows it
  const offset = () => {
    const r = window.frameElement?.getBoundingClientRect();
    return { x: r?.left ?? 0, y: r?.top ?? 0 };
  };
  const layer = () => isSheet(label) && !!desk?.layout.narrow();
  document.addEventListener("pointermove", (e) => {
    const o = offset();
    desk?.pointerMoved(e.clientX + o.x, e.clientY + o.y, e.screenX, e.screenY, e.buttons);
    // a sheet over the panel stays there: its bar is not pulled off (peekPage.ts would detach it)
    if (layer()) e.stopPropagation();
  }, true);
  document.addEventListener("pointerup", () => desk?.pointerReleased(), true);
  if (isSheet(label)) {
    // Escape in a sheet the player clicked into closes it, as it does from the panel (main.ts)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") desk?.closeSheet(label);
    });
    const style = document.createElement("style");
    style.textContent = LAYER_STYLE;
    document.head.append(style);
    const mark = () => document.documentElement.toggleAttribute("data-desk-layer", layer());
    mark();
    // the desk's page decides (its width), not this frame's
    const page = window.parent;
    page.addEventListener("resize", mark);
    window.addEventListener("pagehide", () => page.removeEventListener("resize", mark));
  }
  return desk;
}
