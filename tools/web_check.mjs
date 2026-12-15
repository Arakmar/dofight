// The web build as it goes to the site (dofight.github.io/app/), checked before the release's pull request is made
// (release.yml « web »): every picture of the presentation is there, in French and in English, and nothing is in the
// folder that the page does not need. The build itself fails over its size budget (app/vite.web.config.ts), and the
// pictures' script over theirs (app/e2e/shots.spec.ts); this is the last look before anything leaves the job.
//
//   node tools/web_check.mjs app/dist-web app/e2e/shots.json
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** What the page is made of: its pages, code, style, data and pictures. Anything else (a source map, a stray
 * Markdown file, an archive) is not meant for the site. */
export const ALLOWED = new Set([".html", ".js", ".css", ".json", ".png", ".webp", ".svg", ".ico"]);
export const LANGS = ["fr", "en"];

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

/** What is wrong with the build in `dir` for the pictures `ids` (empty when all is well). */
export function webProblems(dir, ids) {
  if (!existsSync(join(dir, "index.html"))) return [`${dir}: no index.html (run « pnpm build:web »)`];
  const problems = [];
  for (const file of files(dir)) {
    const rel = relative(dir, file).split(sep).join("/");
    const ext = rel.includes(".") ? rel.slice(rel.lastIndexOf(".")) : "";
    if (!ALLOWED.has(ext.toLowerCase())) problems.push(`${rel}: not a kind of file the page uses`);
    // the site is published without Jekyll (.nojekyll), but a dot-file is never part of the page
    if (rel.split("/").some((part) => part.startsWith("."))) problems.push(`${rel}: a hidden file`);
  }
  for (const lang of LANGS) {
    for (const id of ids) {
      const rel = `shots/${lang}/${id}.webp`;
      if (!existsSync(join(dir, rel))) problems.push(`${rel}: missing picture (run « pnpm shots »)`);
    }
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [dir, shotsFile] = process.argv.slice(2);
  if (!dir || !shotsFile) {
    console.error("usage: node tools/web_check.mjs <dist-web> <shots.json>");
    process.exit(2);
  }
  const ids = JSON.parse(readFileSync(shotsFile, "utf8")).shots.map((s) => s.id);
  const problems = webProblems(dir, ids);
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
  console.log(`${dir}: ${files(dir).length} files, ${ids.length * LANGS.length} pictures, nothing out of place`);
}
