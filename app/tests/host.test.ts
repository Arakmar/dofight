import { describe, expect, it } from "vitest";
import { host, hostFor, WEB } from "../src/host";

describe("what this build can do (host.ts)", () => {
  it("can do everything in the installed app: nothing changes for players", () => {
    expect(WEB).toBe(false);
    expect(host).toEqual({ reads: true, windows: true, updates: true, reports: true, shortcuts: true });
  });

  it("can do none of it in a browser tab", () => {
    expect(Object.values(hostFor(true)).every((v) => v === false)).toBe(true);
    expect(Object.keys(hostFor(true)).sort()).toEqual(Object.keys(hostFor(false)).sort());
  });
});
