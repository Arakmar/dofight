import { describe, expect, it } from "vitest";
import { hostFor } from "../src/host";
import { forHost, patchForHost, unusable } from "../src/hostSettings";
import { DEFAULTS } from "../src/settings";

const installed = hostFor(false);
const web = hostFor(true);

describe("the settings a build cannot use (hostSettings.ts)", () => {
  it("are none in the installed app: what is saved is what it uses", () => {
    const saved = { ...DEFAULTS, songe: true, opacity: 0.4 };
    expect(forHost(saved, installed)).toBe(saved);
    expect(unusable(installed)).toEqual([]);
    const patch = { reading: false, opacity: 0.2, shortcut: "Ctrl+KeyK" };
    expect(patchForHost(patch, installed)).toEqual(patch);
  });

  it("are off on the web, whatever is saved: the reading, its options, Songes, the window's own", () => {
    const s = forHost({ ...DEFAULTS, reading: true, songe: true, autoSonge: true, fromHeader: true, autoFight: true, hideWhenAway: true, opacity: 0.3, referenceWindow: "Perso" }, web);
    expect(s).toMatchObject({ reading: false, songe: false, autoSonge: false, fromHeader: false, autoFight: false, hideWhenAway: false, opacity: 1, referenceWindow: null });
    expect(s.theme).toBe(DEFAULTS.theme);
  });

  it("are left out of a change on the web, so they are never saved there", () => {
    expect(patchForHost({ reading: true, songe: true, shortcut: "Ctrl+KeyK", opacity: 0.5, theme: "dark", hoverPeek: false }, web)).toEqual({ theme: "dark", hoverPeek: false });
  });
});
