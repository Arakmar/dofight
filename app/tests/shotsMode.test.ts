import { afterEach, describe, expect, it, vi } from "vitest";
import { hostFor, shotsAsked, shotStorage } from "../src/host";

// The pictures' page (« ?shots=1 », e2e/shots.spec.ts): the web build only. Anywhere else the address changes nothing.
describe("the pictures' page (host.ts)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    history.replaceState(null, "", "/");
    localStorage.clear();
  });

  it("is asked by « ?shots=1 » in the web build only", () => {
    expect(shotsAsked(true, "?shots=1")).toBe(true);
    expect(shotsAsked(true, "?d=1&shots=1&lang=en")).toBe(true);
    expect(shotsAsked(true, "")).toBe(false);
    expect(shotsAsked(true, "?shots=0")).toBe(false);
    expect(shotsAsked(false, "?shots=1")).toBe(false);
  });

  it("changes nothing in the installed app, whatever its address", async () => {
    expect(hostFor(false, true)).toEqual(hostFor(false));
    history.replaceState(null, "", "/index.html?shots=1&store=%7B%22dofight.settings%22%3A%7B%22theme%22%3A%22bonta%22%7D%7D");
    const { host, SHOTS, storage, WEB } = await import("../src/host");
    expect(WEB).toBe(false);
    expect(SHOTS).toBe(false);
    expect(host).toEqual({ reads: true, windows: true, updates: true, reports: true, shortcuts: true, bundled: true });
    expect(storage).toBe(localStorage);
  });

  it("changes nothing on the web page without it", async () => {
    vi.stubEnv("VITE_WEB", "1");
    history.replaceState(null, "", "/app/panel.html?d=1&lang=en");
    const { host, SHOTS, storage } = await import("../src/host");
    expect(SHOTS).toBe(false);
    expect(host).toEqual(hostFor(true));
    expect(storage).toBe(localStorage);
  });

  it("on the web page, shows what the reading and the windows do, from a storage of its own filled by its address", async () => {
    vi.stubEnv("VITE_WEB", "1");
    localStorage.setItem("dofight.settings", JSON.stringify({ theme: "gold" }));
    const store = { "dofight.settings": { theme: "bonta" }, "dofight.guide": "1" };
    history.replaceState(null, "", `/app/panel.html?shots=1&store=${encodeURIComponent(JSON.stringify(store))}`);
    const { host, SHOTS, storage } = await import("../src/host");
    expect(SHOTS).toBe(true);
    expect(host).toEqual({ reads: true, windows: true, updates: false, reports: false, shortcuts: false, bundled: false });
    expect(storage).not.toBe(localStorage);
    expect(JSON.parse(storage.getItem("dofight.settings")!)).toEqual({ theme: "bonta" });
    expect(storage.getItem("dofight.guide")).toBe("1");
    // what the page saves stays in it: the visitor's own settings are not touched
    storage.setItem("dofight.settings", JSON.stringify({ theme: "wabbit" }));
    expect(JSON.parse(localStorage.getItem("dofight.settings")!)).toEqual({ theme: "gold" });
  });

  it("keeps an empty storage for an address it cannot read", () => {
    const s = shotStorage("?shots=1&store=%7Bnot-json");
    expect(s.length).toBe(0);
    s.setItem("a", "1");
    expect([s.length, s.key(0), s.getItem("a")]).toEqual([1, "a", "1"]);
    s.removeItem("a");
    expect(s.getItem("a")).toBeNull();
  });
});
