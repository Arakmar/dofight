/** @tauri-apps/api/window in a browser tab: the app's windows are the desk's frames (desk.ts), its monitor the
 * page, at a scale of 1 (a CSS pixel is a « physical » one: the browser does its own scaling).
 *
 * Only what the app calls is here (the contract test compares it with Tauri's own Window). */
import { deskOf, frameLabel } from "../frame";
import type { UnlistenFn } from "./event";

export class LogicalSize {
  readonly type = "Logical";
  constructor(
    public width: number,
    public height: number,
  ) {}
  toPhysical(scale: number): PhysicalSize {
    return new PhysicalSize(this.width * scale, this.height * scale);
  }
}

export class PhysicalSize {
  readonly type = "Physical";
  constructor(
    public width: number,
    public height: number,
  ) {}
  toLogical(scale: number): LogicalSize {
    return new LogicalSize(this.width / scale, this.height / scale);
  }
}

export class LogicalPosition {
  readonly type = "Logical";
  constructor(
    public x: number,
    public y: number,
  ) {}
  toPhysical(scale: number): PhysicalPosition {
    return new PhysicalPosition(this.x * scale, this.y * scale);
  }
}

export class PhysicalPosition {
  readonly type = "Physical";
  constructor(
    public x: number,
    public y: number,
  ) {}
  toLogical(scale: number): LogicalPosition {
    return new LogicalPosition(this.x / scale, this.y / scale);
  }
}

export interface Monitor {
  name: string | null;
  size: PhysicalSize;
  position: PhysicalPosition;
  workArea: { position: PhysicalPosition; size: PhysicalSize };
  scaleFactor: number;
}

type Handler<T> = (event: { event: string; id: number; payload: T }) => void;

export class Window {
  constructor(readonly label: string) {}

  /** A window of the desk, or null when there is none of that label (closed, or never made). */
  static async getByLabel(label: string): Promise<Window | null> {
    return deskOf().exists(label) ? new Window(label) : null;
  }

  async innerPosition(): Promise<PhysicalPosition> {
    const r = deskOf().rect(this.label);
    return new PhysicalPosition(r.x, r.y);
  }

  async innerSize(): Promise<PhysicalSize> {
    const r = deskOf().rect(this.label);
    return new PhysicalSize(r.width, r.height);
  }

  async scaleFactor(): Promise<number> {
    return 1;
  }

  async isVisible(): Promise<boolean> {
    return deskOf().visible(this.label);
  }

  async isMinimized(): Promise<boolean> {
    return false;
  }

  /** At a scale of 1 a logical size is a physical one. */
  async setSize(size: LogicalSize | PhysicalSize): Promise<void> {
    deskOf().setSize(this.label, size.width, size.height);
  }

  async setPosition(position: LogicalPosition | PhysicalPosition): Promise<void> {
    deskOf().setPosition(this.label, position.x, position.y);
  }

  async show(): Promise<void> {
    deskOf().show(this.label);
  }

  async hide(): Promise<void> {
    deskOf().hide(this.label);
  }

  async close(): Promise<void> {
    deskOf().close(this.label);
  }

  /** The panel's resizing and the sheets' edges are the desk's (side_show, side_detached). */
  async setResizable(_resizable: boolean): Promise<void> {}

  /** A frame takes the keyboard when it is clicked, as a browser does. */
  async setFocusable(_focusable: boolean): Promise<void> {}

  async startDragging(): Promise<void> {
    deskOf().startDragging(this.label);
  }

  async onResized(handler: Handler<PhysicalSize>): Promise<UnlistenFn> {
    return deskOf().onResized(this.label, (width, height) => handler({ event: "tauri://resize", id: 0, payload: new PhysicalSize(width, height) }));
  }

  /** The panel stays where the page put it; a dragged sheet is the player's and tells no one. */
  async onMoved(_handler: Handler<PhysicalPosition>): Promise<UnlistenFn> {
    return () => {};
  }

  /** A tab is closed by the browser, with every frame in it. */
  async onCloseRequested(_handler: (event: { preventDefault(): void }) => void): Promise<UnlistenFn> {
    return () => {};
  }
}

let current: Window | null = null;

export function getCurrentWindow(): Window {
  return (current ??= new Window(frameLabel()));
}

function monitor(): Monitor {
  const r = deskOf().viewport();
  const position = new PhysicalPosition(r.x, r.y);
  const size = new PhysicalSize(r.width, r.height);
  return { name: "browser", position, size, workArea: { position, size }, scaleFactor: 1 };
}

export async function currentMonitor(): Promise<Monitor | null> {
  return monitor();
}

export async function primaryMonitor(): Promise<Monitor | null> {
  return monitor();
}

/** One screen: the browser's page. */
export async function monitorFromPoint(_x: number, _y: number): Promise<Monitor | null> {
  return monitor();
}

/** The pointer in the desk's page, as the frames last saw it (frame.ts). */
export async function cursorPosition(): Promise<PhysicalPosition> {
  const p = deskOf().pointer();
  return new PhysicalPosition(p.x, p.y);
}
