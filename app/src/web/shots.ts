/** The presentation's pictures, as the page shows them (page.ts) and the pictures' script takes them
 * (e2e/shots.spec.ts, which imports this file: it imports nothing of the app). */

/** A picture's size on the page, in CSS pixels (its file has twice as many, for sharp screens): the panel at its
 * width, a spell's sheet at its own (main.ts SPELL_WIDTH). */
export const SHOT_SIZE = { panel: { width: 340, height: 560 }, sheet: { width: 420, height: 600 } } as const;

export const shotSize = (id: string) => (id === "spell" ? SHOT_SIZE.sheet : SHOT_SIZE.panel);

/** Where a picture is, from the page: `dist-web/shots/<lang>/<id>.webp`. */
export const shotPath = (lang: "fr" | "en", id: string) => `shots/${lang}/${id}.webp`;
