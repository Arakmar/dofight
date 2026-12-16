import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SideReadiness } from "../src/sideReady";

describe("SideReadiness (a closed window's label names the next one)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits for the page of a new window made under a closed one's label", async () => {
    const sides = new SideReadiness();
    sides.said("peek-1");
    sides.closed("peek-1"); // the card's window closed by its ✕
    let ready = false;
    void sides.when("peek-1").then(() => (ready = true));
    await vi.advanceTimersByTimeAsync(10);
    expect(ready).toBe(false); // owner's Mac, 2026-12-16: the card was sent before the new page listened
    sides.said("peek-1");
    await vi.advanceTimersByTimeAsync(0);
    expect(ready).toBe(true);
  });

  it("answers at once for a page that spoke before its label came back", async () => {
    const sides = new SideReadiness();
    sides.said("peek-2");
    expect(sides.has("peek-2")).toBe(true);
    await expect(sides.when("peek-2")).resolves.toBe(true);
  });

  it("gives up waiting after its timeout, and says the page never spoke", async () => {
    const sides = new SideReadiness();
    let answer: boolean | null = null;
    void sides.when("peek-3", 5000).then((ok) => (answer = ok));
    await vi.advanceTimersByTimeAsync(5000);
    expect(answer).toBe(false);
  });
});
