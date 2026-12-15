/** Where the app finds a file of data/ (the snapshot, the summaries, the icons, the guide's pictures): under the
 * build's base path. « / » in the installed app, so its paths are what they always were; the web page lives under
 * a folder of the site (`vite.web.config.ts`, base « /app/ »), where an absolute « /icons/… » would miss.
 *
 * Every path to data/ goes through here (a test looks for literal ones in src/). */
export function dataUrl(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\/+/, "");
}
