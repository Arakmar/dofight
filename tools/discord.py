"""Reads the players' suggestions from the Dofight Discord, read-only: #suggestions-in-app (what the app's
« Suggestion » button sends) and the threads of the #suggestions forum (what players post themselves).

python -m tools.discord          # the messages posted since the last read
python -m tools.discord --all    # the last 100 messages of the channel and of each thread, read or not

Each message goes to .cache/discord/<message id>.md (its text, the embed the app sends: title, description, fields)
and its attachments (dofight-log.txt…) to .cache/discord/<message id>/; a forum thread's messages go to
.cache/discord/thread-<thread id>/ the same way. The ids printed at the end are the new ones.

The bot token and the channel id live outside the repo, in ~/.dofight/discord-token and ~/.dofight/discord-channel
(the « Dofight Engineer » bot, which can only view the channel and read its history). Nothing is ever written to Discord.
"""

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".cache" / "discord"
STATE = OUT / "state.json"
API = "https://discord.com/api/v10"
TOKEN_FILE = Path.home() / ".dofight" / "discord-token"
CHANNEL_FILE = Path.home() / ".dofight" / "discord-channel"  # the id of #suggestions-in-app
FORUM_FILE = Path.home() / ".dofight" / "discord-forum"  # the id of the #suggestions forum (optional)
USER_AGENT = "DiscordBot (https://github.com/dofight, 1.0)"


def channel() -> str:
    return CHANNEL_FILE.read_bytes().decode("utf-8-sig").strip()


def forum() -> str | None:
    return FORUM_FILE.read_bytes().decode("utf-8-sig").strip() if FORUM_FILE.exists() else None


def forum_threads(forum_id: str, active: list[dict], archived: list[dict]) -> list[dict]:
    """The forum's threads, open or archived, each once, the most recently active first. Players post their
    suggestions there now (2026-12-16: one message in #suggestions-in-app's last 100, the threads busy)."""
    seen = {}
    for t in active + archived:
        if t.get("parent_id") == forum_id:
            seen.setdefault(t["id"], t)
    return sorted(seen.values(), key=lambda t: int(t.get("last_message_id") or t["id"]), reverse=True)


def save(m: dict, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{m['id']}.md").write_text(as_markdown(m), encoding="utf-8")
    for a in m.get("attachments") or []:
        folder = out / m["id"]
        folder.mkdir(exist_ok=True)
        # Discord's CDN link is signed: no token needed (nor sent)
        (folder / Path(a["filename"]).name).write_bytes(get(a["url"], auth=False))


def read_forum(forum_id: str, state: dict, everything: bool) -> list[tuple[dict, list[dict]]]:
    """The new messages of each thread of the forum, (thread, messages) for those with some."""
    guild = json.loads(get(f"{API}/channels/{forum_id}"))["guild_id"]
    active = json.loads(get(f"{API}/guilds/{guild}/threads/active"))["threads"]
    archived = json.loads(get(f"{API}/channels/{forum_id}/threads/archived/public?limit=50"))["threads"]
    seen = state.setdefault("threads", {})
    found = []
    for t in forum_threads(forum_id, active, archived):
        after = None if everything else seen.get(t["id"])
        if after and int(after) >= int(t.get("last_message_id") or 0):
            continue
        url = f"{API}/channels/{t['id']}/messages?limit=100" + (f"&after={after}" if after else "")
        messages = sorted(json.loads(get(url)), key=lambda m: int(m["id"]))
        for m in messages:
            save(m, OUT / f"thread-{t['id']}")
        if messages:
            seen[t["id"]] = max(messages[-1]["id"], seen.get(t["id"]) or "0", key=int)
            found.append((t, messages))
    return found


def token() -> str:
    raw = TOKEN_FILE.read_bytes()
    for bom in (b"\xef\xbb\xbf", b"\xff\xfe"):
        if raw.startswith(bom):
            raw = raw[len(bom):]
    text = raw.decode("utf-16-le" if b"\x00" in raw else "utf-8")
    return text.strip()


def get(url: str, auth: bool = True) -> bytes:
    headers = {"User-Agent": USER_AGENT}
    if auth:
        headers["Authorization"] = f"Bot {token()}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as resp:
        return resp.read()


def as_markdown(m: dict) -> str:
    lines = [f"# Message {m['id']}", f"From: {m['author'].get('username', '?')} · {m['timestamp']}", ""]
    if m.get("content"):
        lines += [m["content"], ""]
    for e in m.get("embeds") or []:
        if e.get("title"):
            lines.append(f"## {e['title']}")
        if e.get("description"):
            lines += [e["description"], ""]
        for f in e.get("fields") or []:
            lines += [f"**{f.get('name', '')}**", f.get("value", ""), ""]
    for a in m.get("attachments") or []:
        lines.append(f"Attachment: {m['id']}/{a['filename']}")
    return "\n".join(lines).rstrip() + "\n"


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    OUT.mkdir(parents=True, exist_ok=True)
    state = json.loads(STATE.read_text(encoding="utf-8")) if STATE.exists() else {}
    after = None if "--all" in argv else state.get("last")
    url = f"{API}/channels/{channel()}/messages?limit=100" + (f"&after={after}" if after else "")
    try:
        messages = sorted(json.loads(get(url)), key=lambda m: int(m["id"]))
    except urllib.error.HTTPError as e:
        reason = {401: "the token is wrong (~/.dofight/discord-token)",
                  403: "the bot cannot see #suggestions-in-app: give it View Channel and Read Message History there"}
        print(f"Discord said {e.code}: {reason.get(e.code, e.read()[:200])}")
        return 1
    for m in messages:
        save(m, OUT)
    if messages:
        state["last"] = max(messages[-1]["id"], state.get("last") or "0", key=int)
    threads = []
    if forum_id := forum():
        try:
            threads = read_forum(forum_id, state, "--all" in argv)
        except urllib.error.HTTPError as e:
            print(f"Discord said {e.code} on the forum: give the bot View Channel and Read Message History there")
    STATE.write_text(json.dumps(state), encoding="utf-8")
    print(f"{len(messages)} message(s) in {OUT}")
    for m in messages:
        print(f"  {m['id']}  {m['timestamp'][:16]}  {(m.get('embeds') or [{}])[0].get('title') or (m.get('content') or '')[:60]}")
    for t, ms in threads:
        print(f"{len(ms)} message(s) in thread « {t['name']} » ({OUT / ('thread-' + t['id'])})")
        for m in ms:
            print(f"  {m['id']}  {m['timestamp'][:16]}  {((m.get('content') or '').splitlines() or [''])[0][:60]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
