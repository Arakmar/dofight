from tools import discord


def test_the_channel_id_is_read_from_outside_the_repo(tmp_path, monkeypatch):
    path = tmp_path / "discord-channel"
    path.write_bytes(b"\xef\xbb\xbf123456789\r\n")  # as PowerShell's Set-Content may write it
    monkeypatch.setattr(discord, "CHANNEL_FILE", path)
    assert discord.channel() == "123456789"


def test_forum_threads_are_the_forums_own_each_once_newest_first():
    active = [{"id": "1", "parent_id": "F", "last_message_id": "10"}, {"id": "2", "parent_id": "other", "last_message_id": "99"},
              {"id": "3", "parent_id": "F", "last_message_id": "30"}]
    archived = [{"id": "1", "parent_id": "F", "last_message_id": "10"}, {"id": "4", "parent_id": "F", "last_message_id": "20"}]
    assert [t["id"] for t in discord.forum_threads("F", active, archived)] == ["3", "4", "1"]
