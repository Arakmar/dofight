import { describe, expect, it } from "vitest";
import { BackStack, type Hist, type Layer } from "../src/web/back";
import { focusAtStart, withoutPlace } from "../src/site";

// The browser's Back button on the web page (web/back.ts): it closes what was opened, the last first, before it leaves
// the page.

/** A page's history as a browser keeps it: entries, the one shown, and the moves that come back as popstate. */
class FakeHistory implements Hist {
  entries: { state: unknown; url: string }[] = [{ state: null, url: "/app/" }];
  at = 0;
  private moves: number[] = [];
  get state(): unknown {
    return this.entries[this.at].state;
  }
  get url(): string {
    return this.entries[this.at].url;
  }
  pushState(state: unknown, _: string, url?: string | null): void {
    this.entries.splice(this.at + 1, Infinity, { state, url: url ?? this.url });
    this.at++;
  }
  replaceState(state: unknown, _: string, url?: string | null): void {
    this.entries[this.at] = { state, url: url ?? this.url };
  }
  go(delta: number): void {
    this.moves.push(delta); // a browser moves later, then tells the page
  }
  /** The visitor's Back (-1) or Forward (+1): the page is told at once. */
  press(delta: number, stack: BackStack): void {
    this.at += delta;
    stack.popped(this.state);
  }
  /** The moves the page asked for take place. */
  settle(stack: BackStack): void {
    for (const delta of this.moves.splice(0)) {
      this.at += delta;
      stack.popped(this.state);
    }
  }
}

function setup() {
  const hist = new FakeHistory();
  const closed: Layer[] = [];
  const stack = new BackStack(hist, (layer) => closed.push(layer));
  return { hist, closed, stack };
}

describe("the Back button of the web page", () => {
  it("closes the sheet, then the « App » tab, then leaves the place, and only then the page", () => {
    const { hist, closed, stack } = setup();
    stack.opened("place", "/app/?d=1");
    stack.opened("tab");
    stack.opened("sheet:peek");
    expect(hist.entries).toHaveLength(4);
    expect(hist.url).toBe("/app/?d=1");
    hist.press(-1, stack);
    expect(closed).toEqual(["sheet:peek"]);
    hist.press(-1, stack);
    hist.press(-1, stack);
    expect(closed).toEqual(["sheet:peek", "tab", "place"]);
    expect(stack.layers()).toEqual([]);
    expect(hist.at).toBe(0); // the next Back leaves the page
  });

  it("takes back the entry of a layer the page closed itself, so the next Back closes the next layer", () => {
    const { hist, closed, stack } = setup();
    stack.opened("place");
    stack.opened("sheet:peek");
    stack.closed("sheet:peek"); // its ✕
    hist.settle(stack);
    expect(hist.at).toBe(1);
    expect(closed).toEqual([]);
    hist.press(-1, stack);
    expect(closed).toEqual(["place"]);
  });

  it("opens a layer once, and forgets one it does not know", () => {
    const { hist, stack } = setup();
    stack.opened("sheet:peek");
    stack.opened("sheet:peek");
    stack.closed("tab");
    expect(hist.entries).toHaveLength(2);
    expect(stack.layers()).toEqual(["sheet:peek"]);
  });

  it("undoes a Forward: there is nothing to open again", () => {
    const { hist, closed, stack } = setup();
    stack.opened("place");
    stack.opened("sheet:peek");
    hist.press(-1, stack);
    hist.press(+1, stack);
    hist.settle(stack);
    expect(hist.at).toBe(1);
    expect(closed).toEqual(["sheet:peek"]);
    expect(stack.layers()).toEqual(["place"]);
  });

  it("waits for its own moves when two layers close at once", () => {
    const { hist, closed, stack } = setup();
    stack.opened("place");
    stack.opened("tab");
    stack.opened("sheet:peek");
    stack.closed("sheet:peek");
    stack.closed("tab");
    hist.settle(stack);
    expect(hist.at).toBe(1);
    expect(closed).toEqual([]);
    hist.press(-1, stack);
    expect(closed).toEqual(["place"]);
  });
});

describe("the page's address without its place", () => {
  it("keeps the language and the other parameters", () => {
    expect(withoutPlace("/app/?d=1&lang=en")).toBe("/app/?lang=en");
    expect(withoutPlace("/app/?z=Plaine+des+Scarafeuilles")).toBe("/app/");
    expect(withoutPlace("/app/?m=147&x=1#ankama")).toBe("/app/?x=1#ankama");
  });
});

describe("the cursor in the search at the start", () => {
  const page = (matching: string[]) => ({ matchMedia: (q: string) => ({ matches: matching.includes(q) }) }) as unknown as Window;
  it("goes there on a computer, not on a phone's width or a touch screen (the keyboard would open)", () => {
    expect(focusAtStart(page([]))).toBe(true);
    expect(focusAtStart(page(["(max-width: 700px)"]))).toBe(false);
    expect(focusAtStart(page(["(pointer: coarse)"]))).toBe(false);
  });
});
