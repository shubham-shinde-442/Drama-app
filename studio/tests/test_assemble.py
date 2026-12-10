"""Assembler: how a shot's visual is chosen (no ffmpeg), and a small end-to-end build (needs Pillow + ffmpeg; skipped without)."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from studio import assemble, core

FIX = Path(__file__).parent / "fixtures"


@pytest.fixture
def ep_dir(tmp_path):
    (tmp_path / "series" / "room-12").mkdir(parents=True)
    shutil.copy(FIX / "bible.json", tmp_path / "series" / "room-12" / "bible.json")
    ep = tmp_path / "episodes" / "room-12" / "ep01"
    ep.mkdir(parents=True)
    data = json.loads((FIX / "episode.json").read_text())
    data["shots"] = data["shots"][:2]
    (ep / "episode.json").write_text(json.dumps(data))
    return ep


def _make(ep_dir, stage, name, *, tracked=True, shot="s01", content=b"x"):
    d = core.episode_paths(ep_dir).work(stage)
    d.mkdir(parents=True, exist_ok=True)
    (d / name).write_bytes(content)
    extra = {"fingerprint": "abc"} if tracked else {}
    core.add_manifest_entry(ep_dir, stage, shot, core.manifest_entry(name, "m", 1, {}, **extra))
    return d / name


def test_placeholder_when_nothing_is_picked_or_tracked(ep_dir):
    shots = core.load_episode(ep_dir)["shots"]
    src = assemble.pick_sources(ep_dir, shots, auto_pick=True)
    assert {v["mode"] for v in src.values()} == {"placeholder"}


def test_owner_pick_beats_auto_pick_and_upscale_beats_motion(ep_dir):
    shots = core.load_episode(ep_dir)["shots"]
    sid = shots[0]["id"]
    _make(ep_dir, "motion", f"{sid}_lora4_v1.mp4", shot=sid)
    up = _make(ep_dir, "upscale", f"{sid}_lora4_qe_v1_up.mp4", shot=sid)
    auto = assemble.pick_sources(ep_dir, shots, auto_pick=True)[sid]
    assert auto["mode"] == "upscale" and auto["file"] == up and auto["chosen_by"] == "auto"
    picked = _make(ep_dir, "motion", f"{sid}_nolora_v1.mp4", shot=sid)
    core.set_pick(ep_dir, "motion", sid, picked.name)
    owner = assemble.pick_sources(ep_dir, shots, auto_pick=True)[sid]
    assert owner["mode"] == "motion" and owner["file"] == picked and owner["chosen_by"] == "owner"


def test_auto_pick_ignores_outputs_whose_inputs_are_not_tracked(ep_dir):
    shots = core.load_episode(ep_dir)["shots"]
    sid = shots[0]["id"]
    _make(ep_dir, "motion", f"{sid}_lora4_v1.mp4", tracked=False, shot=sid)          # an OLD file, like the stale clips found in the identity test
    assert assemble.pick_sources(ep_dir, shots, auto_pick=True)[sid]["mode"] == "placeholder"
    kf = _make(ep_dir, "keyframes", f"{sid}_qe_v1.png", shot=sid)
    got = assemble.pick_sources(ep_dir, shots, auto_pick=True)[sid]
    assert got["mode"] == "keyframe" and got["file"] == kf


def test_without_auto_pick_only_owner_picks_count(ep_dir):
    shots = core.load_episode(ep_dir)["shots"]
    _make(ep_dir, "upscale", f"{shots[0]['id']}_x_up.mp4", shot=shots[0]["id"])
    assert assemble.pick_sources(ep_dir, shots)[shots[0]["id"]]["mode"] == "placeholder"


def test_end_to_end_build_has_colour_tags_vtt_and_provenance(ep_dir):
    pytest.importorskip("PIL")
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg not installed")
    shots = core.load_episode(ep_dir)["shots"]
    sid = shots[0]["id"]
    clip = core.episode_paths(ep_dir).work("upscale")
    clip.mkdir(parents=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=270x480:rate=16", "-t", "6",
                    "-pix_fmt", "yuv420p", str(clip / f"{sid}_x_up.mp4")], check=True)
    core.add_manifest_entry(ep_dir, "upscale", sid, core.manifest_entry(f"{sid}_x_up.mp4", "m", 1, {}, fingerprint="abc"))
    meta = assemble.assemble(ep_dir, voices=False, auto_pick=True, size=(270, 480), sound=False, captions="burn", crf=28, max_mbps=1)
    out = core.episode_paths(ep_dir).out / "room-12_e01.mp4"
    assert out.is_file() and out.with_suffix(".vtt").read_text().startswith("WEBVTT")
    probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                       "stream=width,height,codec_name,color_range,color_space,color_transfer,color_primaries",
                                       "-of", "json", str(out)], capture_output=True, text=True).stdout)["streams"][0]
    assert (probe["width"], probe["height"], probe["codec_name"]) == (270, 480, "h264")
    assert (probe["color_range"], probe["color_space"], probe["color_transfer"], probe["color_primaries"]) == ("tv", "bt709", "bt709", "bt709")
    record = json.loads(out.with_suffix(".json").read_text())
    assert record["test_only"] and record["label"] == "AI-GENERATED · TEST ONLY"
    assert record["shots"][0]["mode"] == "upscale" and record["shots"][0]["sha256"]
    assert record["shots"][1]["mode"] == "placeholder"
    assert meta["total_s"] > sum(s["duration"] for s in shots)                      # the end card adds time


def test_stage_entry_point_dry_run_lists_one_job_and_flags_placeholders(ep_dir):
    res = assemble.run(ep_dir, dry_run=True)
    assert len(res["jobs"]) == 1 and res["jobs"][0]["stage"] == "assemble" and res["jobs"][0]["outputs"] == ["room-12_e01.mp4"]
    assert "placeholder" in res["jobs"][0]["note"]
