// node --test tools/announce.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const dir = mkdtempSync(join(tmpdir(), "announce-"));
const notes = join(dir, "v9.9.9.md");
writeFileSync(notes, "Résumé / Summary\n\n## Français\n\n**Corrections**\n- Une correction.\n\n## English\n\n**Fixes**\n- A fix.\n");

function run(...lang) {
  const out = join(dir, `out-${lang.join("") || "both"}.json`);
  execFileSync(process.execPath, ["tools/announce.mjs", "v9.9.9", notes, out, ...lang]);
  return JSON.parse(readFileSync(out, "utf8")).embeds.map((e) => e.title);
}

test("one language per channel, both for a shared one", () => {
  assert.deepEqual(run("fr"), ["🇫🇷 Dofight v9.9.9 est sorti"]);
  assert.deepEqual(run("en"), ["🇬🇧 Dofight v9.9.9 is out"]);
  assert.deepEqual(run(), ["🇫🇷 Dofight v9.9.9 est sorti", "🇬🇧 Dofight v9.9.9 is out"]);
});

test("two embeds in one post never share a url (Discord would show the first only)", () => {
  const out = join(dir, "urls.json");
  execFileSync(process.execPath, ["tools/announce.mjs", "v9.9.9", notes, out]);
  const urls = JSON.parse(readFileSync(out, "utf8")).embeds.map((e) => e.url).filter(Boolean);
  assert.equal(new Set(urls).size, urls.length);
});
