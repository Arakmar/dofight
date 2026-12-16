import { patchStats } from "./monster";
import { sheetBar } from "./sheetBar";

// A monster's card in a window of its own (F7, owner 2026-12-16): the panel sends it drawn again whenever what it shows
// changes; the window lays it out in place.

/** Lays the card out: the first time with its bar, then in place, keeping what the player is doing in it (the level
 * field being typed in, « + N autres sorts » opened, the scroll). */
export function drawCard(box: HTMLElement, html: string): void {
  const holder = box.ownerDocument.createElement("div");
  holder.innerHTML = html;
  const fresh = holder.firstElementChild as HTMLElement | null;
  if (!fresh) return;
  const old = box.firstElementChild instanceof HTMLElement && box.firstElementChild.classList.contains("mob") ? box.firstElementChild : null;
  if (!old) {
    box.replaceChildren(fresh);
    fresh.insertAdjacentHTML("afterbegin", sheetBar(true));
    return;
  }
  const stats = old.querySelector<HTMLElement>(".lvlstats");
  const next = fresh.querySelector<HTMLElement>(".lvlstats");
  if (stats && next) {
    patchStats(stats, next.outerHTML);
    // the same node when only values changed (a chip keeps the focus, the field the typing); patchStats replaces what
    // changed shape (the resistances hidden), so the node taken is the one now in the card
    next.replaceWith(old.querySelector<HTMLElement>(".lvlstats") ?? next);
  }
  if (old.querySelector<HTMLDetailsElement>("details.spmore")?.open) fresh.querySelector<HTMLDetailsElement>("details.spmore")?.setAttribute("open", "");
  const bar = old.querySelector(":scope > .peek-bar");
  if (bar) fresh.prepend(bar);
  fresh.classList.toggle("sb-overlay", old.classList.contains("sb-overlay"));
  const scroll = old.scrollTop;
  old.replaceWith(fresh);
  fresh.scrollTop = scroll;
}
