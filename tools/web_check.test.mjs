// node --test tools/web_check.test.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { webProblems } from "./web_check.mjs";

const root = join(import.meta.dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");

/** A web build in a temporary folder: the given files, each with a few bytes. */
function build(paths) {
  const dir = mkdtempSync(join(tmpdir(), "dofight-web-"));
  for (const p of paths) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), "x");
  }
  return dir;
}

const PAGE = ["index.html", "panel.html", "assets/main-abc.js", "assets/main-abc.css", "snapshot/dungeons.json", "icons/1.webp", "icons/2.png"];
const SHOTS = ["shots/fr/a.webp", "shots/fr/b.webp", "shots/en/a.webp", "shots/en/b.webp"];

test("a whole build, with its pictures in both languages, passes", () => {
  const dir = build([...PAGE, ...SHOTS]);
  try {
    assert.deepEqual(webProblems(dir, ["a", "b"]), []);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("a missing picture stops it, in either language", () => {
  const dir = build([...PAGE, "shots/fr/a.webp", "shots/fr/b.webp", "shots/en/a.webp"]);
  try {
    assert.deepEqual(webProblems(dir, ["a", "b"]), ["shots/en/b.webp: missing picture (run « pnpm shots »)"]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("a file the page does not use, or a hidden one, stops it", () => {
  const dir = build([...PAGE, ...SHOTS, "assets/main-abc.js.map", "notes.md", "icons/.DS_Store"]);
  try {
    const problems = webProblems(dir, ["a", "b"]);
    assert.equal(problems.length, 4);
    assert.ok(problems.some((p) => p.startsWith("assets/main-abc.js.map")));
    assert.ok(problems.some((p) => p.startsWith("notes.md")));
    assert.ok(problems.some((p) => p === "icons/.DS_Store: a hidden file"));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("no build at all stops it", () => {
  const dir = build([]);
  try {
    assert.match(webProblems(dir, ["a"])[0], /no index\.html/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

// The pictures are taken in the Playwright image of the version the app pins: a bump of one without the other would
// run a test runner against another version's browser, or fail to find it.
test("the pictures' image is the Playwright version app/package.json pins, named by its digest", () => {
  const pinned = JSON.parse(read("app/package.json")).devDependencies["@playwright/test"];
  assert.match(pinned, /^\d+\.\d+\.\d+$/, "an exact version, not a range");
  const image = read("app/e2e/linux-shots.sh").match(/^IMAGE="([^"]+)"$/m)?.[1];
  assert.ok(image, "linux-shots.sh names its image");
  assert.match(image, new RegExp(`^mcr\\.microsoft\\.com/playwright:v${pinned.replace(/\./g, "\\.")}-noble@sha256:[0-9a-f]{64}$`));
});

test("both workflows take the pictures with that script, and the release checks the folder before its pull request", () => {
  for (const wf of [".github/workflows/tests.yml", ".github/workflows/release.yml"]) {
    const text = read(wf);
    assert.ok(text.includes("run: app/e2e/linux-shots.sh"), wf);
    assert.ok(text.includes("node tools/web_check.mjs app/dist-web app/e2e/shots.json"), wf);
  }
  const release = read(".github/workflows/release.yml");
  const at = (s) => release.indexOf(s);
  assert.ok(at("node tools/web_check.mjs") < at("gh pr create"), "checked before the pull request");
  assert.ok(at("app/e2e/linux-shots.sh") < at("gh pr create"), "pictures before the pull request");
  // the web job never holds the release: after « publish », needed by no job
  assert.match(release, /\n  web:\n    needs: \[publish\]\n/);
  assert.ok(!/needs: \[[^\]]*\bweb\b/.test(release), "no job waits for « web »");
});
