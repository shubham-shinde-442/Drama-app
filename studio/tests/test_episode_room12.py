"""Room 12 pilot + bible: contract checks plus the writing-guide rules (docs/content/WRITING_GUIDE.md).
Runs on the Mac, no GPU, no network:  .venv-studio/bin/python -m pytest studio/tests/test_episode_room12.py -q"""
import json
from pathlib import Path

import pytest

from studio import core, schema

REPO = Path(__file__).resolve().parents[2]
BIBLE = REPO / "series" / "room-12" / "bible.json"
EP_DIR = REPO / "episodes" / "room-12" / "e01"
WORDS_PER_SECOND = 2.5   # planning pace from the writing guide
TAIL = 0.3               # breath after a line before the cut


@pytest.fixture(scope="module")
def bible():
    return json.loads(BIBLE.read_text())


@pytest.fixture(scope="module")
def ep():
    return core.load_episode(EP_DIR, with_bible=True)  # raises on any contract error


def chars_by_id(bible):
    return {c["id"]: c for c in bible["characters"]}


# ------------------------------------------------------------- contract
def test_bible_valid_and_only_story_extras_warn(bible):
    rep = schema.validate_bible(bible)
    assert rep.errors == []
    assert all("unknown key" in w for w in rep.warnings), rep.warnings


def test_bible_cast_and_locations(bible):
    ids = set(chars_by_id(bible))
    assert ids == {"mara", "ellis", "jonah", "warden"}
    assert all(i == i.lower() for i in ids)
    assert 3 <= len(bible["locations"]) <= 5
    assert chars_by_id(bible)["warden"]["visibility"] == "voice_only"
    for c in bible["characters"]:
        assert c["voice"]["engine"] == "qwen3-tts-voicedesign-ref+base-clone"  # chosen after the 2026-12-09 listening test
        assert "fictional" in c["look"].lower() or c["visibility"] == "voice_only"


def test_episode_loads_without_warnings(ep):
    assert ep["_warnings"] == []
    assert ep["series"] == "room-12" and ep["episode"] == 1


def test_duration_and_shot_count(ep):
    total = sum(s["duration"] for s in ep["shots"])
    assert 60 <= total <= 120
    assert abs(total - ep["target_seconds"]) <= 5
    assert 14 <= len(ep["shots"]) <= 60


# ------------------------------------------------------------- writing guide
def test_shot_lengths_and_cast_size(ep):
    for s in ep["shots"]:
        assert 1.2 <= s["duration"] <= 5.0, s["id"]
        assert 1 <= len(s["characters"]) <= 2, s["id"]


def test_dialogue_lines_short_and_fit_their_shot(ep):
    for s in ep["shots"]:
        for d in s["dialogue"]:
            n = len(d["line"].split())
            assert n <= 12, (s["id"], d["line"])
            assert d["start"] + n / WORDS_PER_SECOND + TAIL <= s["duration"] + 1e-6, (s["id"], d["line"])


def test_talk_shots_have_one_visible_speaker(ep, bible):
    hidden = {c["id"] for c in bible["characters"] if c.get("visibility") != "on_screen"}
    talk = [s for s in ep["shots"] if s["kind"] == "talk"]
    assert len(talk) >= 6
    for s in talk:
        speakers = {d["speaker"] for d in s["dialogue"]}
        assert len(speakers) == 1 and speakers <= set(s["characters"]), s["id"]
        assert not speakers & hidden, f"{s['id']}: a hidden character cannot be lip-synced"


def test_hook_and_cliffhanger(ep):
    first, last = ep["shots"][0], ep["shots"][-1]
    assert first["beat"] == "hook" and first["dialogue"][0]["start"] <= 0.3
    assert last["beat"] == "cliffhanger"
    reveal_at, t = None, 0.0
    for s in ep["shots"]:
        if s["beat"] == "reveal" and reveal_at is None:
            reveal_at = t
        t += s["duration"]
    assert 15 <= reveal_at <= 35, f"first twist at {reveal_at}s"


def test_motion_prompts_say_what_stays_stable(ep):
    for s in ep["shots"]:
        assert "camera" in s["motion_prompt"].lower(), s["id"]
        assert "stay" in s["motion_prompt"].lower(), s["id"]


# ------------------------------------------------------------- every scripted episode
ROOM12 = REPO / "episodes" / "room-12"
SCRIPTED = sorted(p.parent for p in ROOM12.glob("e*/episode.json"))
HIDDEN = {"warden"}             # never shown, never a talk-shot speaker (bible world_rules)


@pytest.mark.parametrize("ep_dir", SCRIPTED, ids=lambda p: p.name)
def test_scripted_episode_passes_contract_and_preflight(ep_dir, bible):
    from studio import preflight
    episode = core.load_episode(ep_dir, with_bible=True)
    rep = preflight.preflight(episode)
    assert rep.errors == []
    for s in episode["shots"]:
        assert not HIDDEN & set(s["characters"]), f"{s['id']}: hidden character in frame"
        assert not any(s["kind"] == "talk" and ln["speaker"] in HIDDEN for ln in s["dialogue"])
    assert episode["shots"][0]["beat"] == "hook" and episode["shots"][-1]["beat"] == "cliffhanger"


def test_cliffhanger_types_do_not_repeat_between_consecutive_episodes():
    """Outline rule: no two consecutive episodes end on the same cliffhanger type (SEASON_1.md)."""
    import re
    rows = re.findall(r"^\| (\d+) \|.*?\[(\w+)\]", (REPO / "series" / "room-12" / "SEASON_1.md").read_text(), re.M)
    types = {int(n): t for n, t in rows}
    assert len(types) == 20
    assert all(types[n] != types[n + 1] for n in range(1, 20))
