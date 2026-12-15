/** The settings a build without some ability cannot use (host.ts): their rows are hidden (index.html `data-host`),
 * and whatever is saved or pasted for them changes nothing there. In the installed app every key is usable and
 * these functions give back what they are given. */
import type { Ability, Host } from "./host";
import type { Settings } from "./settings";

/** Each ability's settings, at the value they take where it is missing. */
const NEEDS: Partial<Record<Ability, Partial<Settings>>> = {
  // « Lecture de l'écran », its options, the Songes mode and the Dofus window to read: nothing is read
  reads: { reading: false, readingBefore: [], fromHeader: false, autoFight: false, autoSonge: false, hideWhenAway: false, songe: false, referenceWindow: null },
  // the panel's own window: it stays where the page puts it, opaque
  windows: { locked: true, opacity: 1 },
  // the global shortcut: none (the search and filter ones work inside the page)
  shortcuts: {},
};

/** The settings keys this build cannot use. */
export function unusable(h: Host): (keyof Settings)[] {
  const out: (keyof Settings)[] = [];
  for (const [ability, values] of Object.entries(NEEDS) as [Ability, Partial<Settings>][]) {
    if (!h[ability]) out.push(...(Object.keys(values) as (keyof Settings)[]));
  }
  if (!h.shortcuts) out.push("shortcut");
  return out;
}

/** The settings as this build uses them: what it cannot do is off, whatever is saved. */
export function forHost(s: Settings, h: Host): Settings {
  let out = s;
  for (const [ability, values] of Object.entries(NEEDS) as [Ability, Partial<Settings>][]) {
    if (!h[ability]) out = { ...out, ...values };
  }
  return out;
}

/** A change, less what this build cannot use (a pasted set of settings keeps only the keys it shows). */
export function patchForHost(patch: Partial<Settings>, h: Host): Partial<Settings> {
  const drop = new Set<string>(unusable(h));
  return Object.fromEntries(Object.entries(patch).filter(([k]) => !drop.has(k))) as Partial<Settings>;
}
