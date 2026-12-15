/** @tauri-apps/api/event in a browser tab: the desk's bus, shared by every frame (desk.ts Bus). Delivered later, as
 * Tauri delivers, and as JSON, as Tauri's payloads are. No event of the screen reading is ever sent here. */
import { deskOf, frameLabel } from "../frame";

export type UnlistenFn = () => void;
export interface Event<T> {
  event: string;
  id: number;
  payload: T;
}
export type EventCallback<T> = (event: Event<T>) => void;

export async function listen<T>(event: string, handler: EventCallback<T>): Promise<UnlistenFn> {
  const bus = deskOf().bus;
  const id: number = bus.listen(event, frameLabel(), (json) => {
    window.setTimeout(() => handler({ event, id, payload: (json === undefined ? null : JSON.parse(json)) as T }));
  });
  return () => bus.unlisten(id);
}

export async function emit(event: string, payload?: unknown): Promise<void> {
  deskOf().bus.emit(event, payload === undefined ? undefined : JSON.stringify(payload));
}
