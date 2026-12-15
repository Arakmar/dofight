/** This page as one of the desk's frames (desk.ts): its label and its desk. Imported by every shim module. */
import { findDesk, type Desk } from "./desk";

/** The window's label, as Tauri names it: the desk names each frame after its window (« peek », « preview »…); the
 * panel's page, or a page opened alone, is « panel ». */
export const frameLabel = (): string => window.name || "panel";

let desk: Desk | null = null;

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
  document.addEventListener("pointermove", (e) => {
    const o = offset();
    desk?.pointerMoved(e.clientX + o.x, e.clientY + o.y, e.screenX, e.screenY, e.buttons);
  }, true);
  document.addEventListener("pointerup", () => desk?.pointerReleased(), true);
  return desk;
}
