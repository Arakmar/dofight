// The web build: the same app in a browser tab (`pnpm dev:web`, `pnpm build:web`), for the site's « /app/ ».
// The installed app's build (vite.config.ts) is untouched: the Tauri modules are swapped for the shim here only.
import { defineConfig, type Plugin } from "vite";
import { readdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
// @ts-expect-error type error without @types/node package
import process from "node:process";
import { SHIMS } from "./src/web/shims.ts";
import { BUDGET, FRENCH_DATA, overBudget } from "./src/web/budget.ts";

const here = import.meta.dirname;
const BASE = "/app/";
const OUT = resolve(here, "dist-web");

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
  plugins: [pages(), budget()],
  clearScreen: false,
  server: { port: 1430, watch: { ignored: ["**/src-tauri/**"] } },
  preview: { port: 1431 },
});
