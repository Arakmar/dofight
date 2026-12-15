import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { applyHost, host, hostFor, WEB } from "../src/host";

describe("what this build can do (host.ts)", () => {
  it("can do everything in the installed app: nothing changes for players", () => {
    expect(WEB).toBe(false);
    expect(host).toEqual({ reads: true, windows: true, updates: true, reports: true, shortcuts: true, bundled: true });
  });

  it("hides nothing in the installed app, and in a browser tab exactly the page's marks", () => {
    const html = readFileSync(resolve(__dirname, "../index.html"), "utf-8");
    const page = () => new DOMParser().parseFromString(html, "text/html");
    const installed = page();
    expect(applyHost(installed, hostFor(false))).toEqual([]);
    expect(installed.querySelectorAll("[data-host-off]")).toHaveLength(0);
    expect(installed.getElementById("web-note")!.hidden).toBe(true); // the web's note stays hidden
    const web = page();
    const off = applyHost(web, hostFor(true));
    expect(off.length).toBe(web.querySelectorAll("[data-host]").length);
    expect(web.getElementById("web-note")!.hidden).toBe(false);
  });

  it("refuses a mark that names no ability", () => {
    const doc = new DOMParser().parseFromString('<p data-host="screens"></p>', "text/html");
    expect(() => applyHost(doc, hostFor(true))).toThrow(/screens/);
  });

  it("can do none of it in a browser tab", () => {
    expect(Object.values(hostFor(true)).every((v) => v === false)).toBe(true);
    expect(Object.keys(hostFor(true)).sort()).toEqual(Object.keys(hostFor(false)).sort());
  });
});
