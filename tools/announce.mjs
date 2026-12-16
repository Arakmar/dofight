// The Discord announcement of a release (used by the release workflow): the French notes, the English ones, or both
// in one post for a channel both languages share, with a link to the release page. Each language has its own
// channel since 2026-12-16 (#annonces for the fr role, #news for the en role).
// Usage: node tools/announce.mjs <tag> <notes.md> <out.json> [fr|en]
import { readFileSync, writeFileSync } from "node:fs";

const [tag, notesFile, out, lang] = process.argv.slice(2);
const text = readFileSync(notesFile, "utf8").replace(/\r/g, "");
const url = `https://github.com/${process.env.RELEASE_REPO || "dofight/dofight"}/releases/tag/${tag}`;

/** The part of the notes under « ## <title> » (up to the next « ## »), bullets wrapped on two lines joined. */
function section(title) {
  const m = text.match(new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  if (!m) return "";
  // the install line (« Dofight se met à jour tout seul », « Télécharge… ») is for the release page, not for #news:
  // the post starts at the first heading or bullet
  const lines = m[1].trim().replace(/\n {2,}/g, " ").split("\n");
  const start = lines.findIndex((l) => /^(\*\*|- )/.test(l));
  const body = (start > 0 ? lines.slice(start) : lines).join("\n").trim();
  if (body.length <= 1900) return body; // two embeds share Discord's 6000 characters
  const cut = body.lastIndexOf("\n- ", 1900); // end on a whole bullet
  return `${body.slice(0, cut > 0 ? cut : 1900)}\n…`;
}

const fr = section("Français");
const en = section("English");
const embeds = [];
if (fr && lang !== "en") embeds.push({ title: `🇫🇷 Dofight ${tag} est sorti`, url, description: `${fr}\n\n[Notes complètes et téléchargement](${url})`, color: 0xe7b43c });
// Discord shows embeds that share a url as one, the first only: the English one has none when both are posted
// together (v1.24.3 to v1.26.0 showed only the French in #news)
if (en && lang !== "fr") embeds.push({ title: `🇬🇧 Dofight ${tag} is out`, ...(embeds.length ? {} : { url }), description: `${en}\n\n[Full notes and download](${url})`, color: 0xe7b43c });
// notes without language sections: the whole text once
if (!embeds.length) embeds.push({ title: `Dofight ${tag}`, url, description: text.trim().slice(0, 3800), color: 0xe7b43c });

writeFileSync(out, JSON.stringify({ username: "Dofight", embeds, allowed_mentions: { parse: [] } })); // never pings
