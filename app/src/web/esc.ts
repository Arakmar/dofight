/** Text made safe for HTML, as render/html.ts `esc` does. Its own copy for the presentation (page.ts, sitePage.ts),
 * which the site's build runs in Node (vite.web.config.ts): render/html.ts brings in the panel's modules, which read
 * the build's base path as they load. */
export function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
