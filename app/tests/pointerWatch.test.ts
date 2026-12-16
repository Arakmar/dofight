// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GEOMETRY_REFRESH, markHovered, onMac, watchPointer, type PointerSource, type WatchedWindow } from "../src/pointerWatch";

function fakes() {
  const calls = { geometry: 0, pointer: 0 };
  const moved: (() => void)[] = [];
  const win: WatchedWindow = {
    innerPosition: async () => (calls.geometry++, { x: 100, y: 100 }),
    innerSize: async () => ({ width: 300, height: 600 }),
    scaleFactor: async () => 1,
    onMoved: async (h) => moved.push(h),
    onResized: async () => {},
  };
  let pointer = { x: 150, y: 200 };
  const source: PointerSource = { cursorPosition: async () => (calls.pointer++, pointer), primaryMonitor: async () => ({ scaleFactor: 1 }) };
  return { win, source, calls, moved, move: (x: number, y: number) => (pointer = { x, y }) };
}

describe("watchPointer (owner, 2026-12-16: kept light)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("asks the window's geometry once, then only the pointer, a look at a time", async () => {
    const f = fakes();
    const seen: unknown[] = [];
    const { stop } = watchPointer(f.win, f.source, () => true, (at) => seen.push(at), 100);
    await vi.advanceTimersByTimeAsync(1000);
    stop();
    expect(f.calls.geometry).toBe(1);
    expect(f.calls.pointer).toBe(10);
    expect(seen).toEqual([{ x: 50, y: 100 }]); // a still pointer is not looked at again
  });

  it("tells a move, and the pointer leaving the window", async () => {
    const f = fakes();
    const seen: unknown[] = [];
    watchPointer(f.win, f.source, () => true, (at) => seen.push(at), 100);
    await vi.advanceTimersByTimeAsync(100);
    f.move(160, 210);
    await vi.advanceTimersByTimeAsync(100);
    f.move(10, 10);
    await vi.advanceTimersByTimeAsync(100);
    expect(seen).toEqual([{ x: 50, y: 100 }, { x: 60, y: 110 }, null]);
  });

  it("asks the geometry again when the window moved, and every few seconds anyway", async () => {
    const f = fakes();
    watchPointer(f.win, f.source, () => true, () => {}, 100);
    await vi.advanceTimersByTimeAsync(100);
    f.moved.forEach((h) => h());
    await vi.advanceTimersByTimeAsync(100);
    expect(f.calls.geometry).toBe(2);
    await vi.advanceTimersByTimeAsync(GEOMETRY_REFRESH + 100);
    expect(f.calls.geometry).toBe(3);
  });

  it("asks nothing while off, and looks again where the pointer stayed once it is on", async () => {
    const f = fakes();
    let on = true;
    const seen: unknown[] = [];
    watchPointer(f.win, f.source, () => on, (at) => seen.push(at), 100);
    await vi.advanceTimersByTimeAsync(100);
    on = false;
    await vi.advanceTimersByTimeAsync(500);
    expect(f.calls.pointer).toBe(1);
    on = true;
    await vi.advanceTimersByTimeAsync(100);
    expect(seen).toHaveLength(2);
  });
});

describe("markHovered (a Mac: no :hover without the focus)", () => {
  it("moves the mark from the header left to the one under the pointer, and off when it leaves", () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    let marked = markHovered(null, a);
    expect(a.classList.contains("hovered")).toBe(true);
    marked = markHovered(marked, b);
    expect([a.classList.contains("hovered"), b.classList.contains("hovered")]).toEqual([false, true]);
    marked = markHovered(marked, null);
    expect(b.classList.contains("hovered")).toBe(false);
    expect(marked).toBeNull();
  });
});

describe("onMac", () => {
  it("tells a Mac's web view from Windows' one", () => {
    expect(onMac("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15")).toBe(true);
    expect(onMac("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/131.0")).toBe(false);
  });
});
