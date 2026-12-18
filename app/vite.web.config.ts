// The web build: the same app in a browser tab (`pnpm dev:web`, `pnpm build:web`), for the site's « /app/ », and the
// presentation at the site's root (/, /en/), written beside it in dist-site/. `pnpm preview:web` serves both as the
// site will (dist-site/ at the root, dist-web/ under /app/), and `pnpm dev:web` does the same from the sources.
// The installed app's build (vite.config.ts) is untouched: the Tauri modules are swapped for the shim here only.
import { defineConfig, type Connect, type Plugin } from "vite";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
// @ts-expect-error type error without @types/node package
import process from "node:process";
import { SHIMS } from "./src/web/shims.ts";
import { BUDGET, FRENCH_DATA, SITE_BUDGET, overBudget } from "./src/web/budget.ts";
import { PART_NAMES, sitePage, type SiteParts } from "./src/web/sitePage.ts";
import { presentationTarget } from "./src/site.ts";
import { sharePages, type PreviewData } from "./src/web/sharePages.ts";

const here = import.meta.dirname;
const BASE = "/app/";
const OUT = resolve(here, "dist-web");
const SITE_SRC = resolve(here, "site");
const SITE_OUT = resolve(here, "dist-site");

// read by host.ts (the web's flags), load.ts (the data's version) and the shim's getVersion
process.env.VITE_WEB = "1";
process.env.VITE_DOFIGHT_VERSION = JSON.parse(readFileSync(resolve(here, "package.json"), "utf8")).version;

/** The site's « /app/ » is the desk (web.html), which holds the panel's page as « panel.html ». The app's pages keep
 * their names in the source (index.html is the installed app's panel): renamed in the build, rewritten in dev. */
function pages(): Plugin {
  return {
    name: "dofight-web-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [path, query] = (req.url ?? "").split(/\?(.*)/s, 2);
        const q = query ? `?${query}` : "";
        if (path === BASE || path === `${BASE}index.html`) req.url = `${BASE}web.html${q}`;
        else if (path === `${BASE}panel.html`) req.url = `${BASE}index.html${q}`;
        next();
      });
    },
    writeBundle() {
      renameSync(join(OUT, "index.html"), join(OUT, "panel.html"));
      renameSync(join(OUT, "web.html"), join(OUT, "index.html"));
    },
  };
}

/** The presentation's files, by their path on the site: its two pages (web/sitePage.ts, from app/site/), its pictures
 * of its own (the pictures of the sections are the web page's, under /app/shots/), and what the site needs around them. */
let previews: Map<string, string> | undefined;
function siteFiles(): Map<string, string | Buffer> {
  const read = (path: string) => readFileSync(join(SITE_SRC, path), "utf8");
  const files = new Map<string, string | Buffer>();
  for (const lang of ["fr", "en"] as const) {
    const parts = { css: read("style.css") } as SiteParts;
    for (const name of PART_NAMES) parts[name] = read(`${lang}/${name}.html`);
    files.set(lang === "fr" ? "index.html" : "en/index.html", sitePage(lang, parts));
  }
  for (const name of readdirSync(join(SITE_SRC, "images"))) files.set(`images/${name}`, readFileSync(join(SITE_SRC, "images", name)));
  // the preview pages of shared links (F20): a dungeon's or a boss's name in Discord, then on to the web version
  const snapshot = (lang: string): PreviewData => {
    const at = resolve(here, "../data/snapshot", lang === "fr" ? "" : lang);
    return { dungeons: JSON.parse(readFileSync(join(at, "dungeons.json"), "utf8")), monsters: JSON.parse(readFileSync(join(at, "monsters.json"), "utf8")) };
  };
  previews ??= sharePages(snapshot("fr"), snapshot("en")); // once: `pnpm dev:web` asks at every request
  for (const [path, html] of previews) files.set(path, html);
  files.set("robots.txt", read("robots.txt"));
  files.set("sitemap.xml", read("sitemap.xml"));
  files.set(".nojekyll", ""); // GitHub Pages serves the files as they are
  return files;
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".txt": "text/plain", ".xml": "application/xml", ".json": "application/json" };

/** Serves the root's files, from `get` (a path on the site, « index.html » for a folder), outside /app/. */
function serveSite(get: (path: string) => string | Buffer | undefined): Connect.NextHandleFunction {
  return (req, res, next) => {
    const path = decodeURIComponent((req.url ?? "/").split(/[?#]/)[0]);
    if (path.startsWith(BASE) || path === BASE.slice(0, -1) || /^\/(@|src\/|node_modules\/|__)/.test(path)) return next();
    if (path === "/en") {
      res.statusCode = 301;
      res.setHeader("Location", "/en/");
      return res.end();
    }
    const file = path.endsWith("/") ? `${path.slice(1)}index.html` : path.slice(1);
    const body = get(file);
    if (body === undefined) return next();
    res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    res.end(body);
  };
}

/** The presentation: written in dist-site/ at the end of the build (held to its budget, src/web/budget.ts), served at
 * the root by `pnpm dev:web` (from the sources, at each request) and `pnpm preview:web` (from dist-site/). */
function site(): Plugin {
  return {
    name: "dofight-site",
    configureServer(server) {
      server.middlewares.use(serveSite((path) => siteFiles().get(path)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveSite((path) => {
        const file = join(SITE_OUT, path);
        return file.startsWith(SITE_OUT) && existsSync(file) && statSync(file).isFile() ? readFileSync(file) : undefined;
      }));
    },
    closeBundle() {
      if (this.meta.watchMode) return;
      rmSync(SITE_OUT, { recursive: true, force: true });
      for (const [path, body] of siteFiles()) {
        mkdirSync(dirname(join(SITE_OUT, path)), { recursive: true });
        writeFileSync(join(SITE_OUT, path), body);
      }
      const pages = ["index.html", "en/index.html"].map((p) => gzipSync(readFileSync(join(SITE_OUT, p)), { level: 5 }).length);
      console.log(`site: ${pages.map((n) => `${(n / 1024).toFixed(1)} KB`).join(" and ")} of HTML (gzipped)`);
      const over = pages.filter((n) => n > SITE_BUDGET.html);
      if (over.length) throw new Error(`the presentation is over its budget: a page is ${(Math.max(...over) / 1024).toFixed(1)} KB gzipped > ${SITE_BUDGET.html / 1024} KB`);
    },
  };
}

/** The page at /app/ used to hold the presentation: a link to one of its parts (`/app/#ankama`, `#features`, the README's
 * and players' links) goes to the root's, before anything of the page loads (site.ts `presentationTarget`, written into
 * the page as it is, so that the function the tests run is the one the page runs). */
function redirect(): Plugin {
  return {
    name: "dofight-web-redirect",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        if (!/web\.html$/.test(ctx.filename)) return html;
        const script = `<script>(function () { var to = (${presentationTarget.toString()})(location.search, location.hash); if (to) location.replace(to); })();</script>`;
        return html.replace("<!-- redirect -->", script);
      },
    },
  };
}

/** Fails the build over the budget (src/web/budget.ts). `DOFIGHT_WEB_NO_DATA=1` (a check of the code alone, without
 * copying data/) measures the code only. */
function budget(): Plugin {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
  const gz = (path: string) => gzipSync(readFileSync(path), { level: 5 }).length;
  return {
    name: "dofight-web-budget",
    apply: "build",
    closeBundle() {
      const all = files(OUT);
      const code = (ext: string) => all.filter((f) => f.startsWith(join(OUT, "assets")) && f.endsWith(ext)).reduce((n, f) => n + gz(f), 0);
      const withData = !process.env.DOFIGHT_WEB_NO_DATA;
      const sizes = {
        js: code(".js"),
        css: code(".css"),
        frenchData: withData ? FRENCH_DATA.reduce((n, p) => n + gz(join(OUT, p)), 0) : 0,
        total: all.reduce((n, f) => n + statSync(f).size, 0),
      };
      const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
      console.log(`web budget: js ${kb(sizes.js)}, css ${kb(sizes.css)}, French data ${kb(sizes.frenchData)} (gzipped), all ${(sizes.total / 1048576).toFixed(1)} MB`);
      const over = overBudget(sizes, BUDGET);
      if (over.length) throw new Error(`web build over its budget: ${over.join("; ")}`);
    },
  };
}

export default defineConfig({
  base: BASE,
  // the snapshot, summaries and icons, as the installed app has them
  publicDir: process.env.DOFIGHT_WEB_NO_DATA ? false : "../data",
  resolve: {
    alias: Object.entries(SHIMS).map(([module, file]) => ({
      find: new RegExp(`^${module.replace(/[/\\-]/g, "\\$&")}$`),
      replacement: resolve(here, "src/web/tauri", file),
    })),
  },
  build: {
    outDir: OUT,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        desk: resolve(here, "web.html"),
        panel: resolve(here, "index.html"),
        preview: resolve(here, "preview.html"),
        peek: resolve(here, "peek.html"),
      },
    },
  },
  plugins: [redirect(), pages(), budget(), site()],
  clearScreen: false,
  server: { port: 1430, watch: { ignored: ["**/src-tauri/**"] } },
  preview: { port: 1431 },
});
