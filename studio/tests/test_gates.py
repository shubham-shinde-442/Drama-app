"""Preflight lint and approval/lock tests: Mac only, no GPU, no network."""
import copy
import json
import shutil
from pathlib import Path

import pytest

from studio import approvals, core, preflight

FIX = Path(__file__).parent / "fixtures"


@pytest.fixture
def ep_dir(tmp_path):
    (tmp_path / "series" / "room-12").mkdir(parents=True)
    shutil.copy(FIX / "bible.json", tmp_path / "series" / "room-12" / "bible.json")
    ep = tmp_path / "episodes" / "room-12" / "ep01"
    ep.mkdir(parents=True)
    shutil.copy(FIX / "episode.json", ep / "episode.json")
    return ep


def episode():
    return json.loads((FIX / "episode.json").read_text())


def pf(ep):
    return preflight.preflight(ep)


# ---------------------------------------------------------------- preflight
def test_fixture_episode_has_no_errors():
    assert pf(episode()).ok


def test_clip_longer_than_wan_limit_is_error():
    ep = episode()
    ep["shots"][0]["duration"] = 5.5
    assert any("longer than one Wan clip" in e for e in pf(ep).errors)


def test_line_too_long_for_shot_is_error_with_fit_hint():
    ep = episode()
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    talk["duration"] = 2.0
    talk["dialogue"][0]["line"] = "one two three four five six seven eight nine ten"
    errs = pf(ep).errors
    assert any("needs" in e and "fits about" in e for e in errs)


def test_exact_fit_is_not_an_error():
    ep = episode()
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    talk["dialogue"][0].update(line="one two three four five", start=0.2)
    talk["duration"] = 0.2 + 5 / preflight.WORDS_PER_SEC + preflight.TAIL_S
    assert not any("needs" in e for e in pf(ep).errors)


def test_line_over_twelve_words_is_error():
    ep = episode()
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    talk["duration"] = 5.0
    talk["dialogue"][0]["line"] = " ".join(["w"] * 13)
    assert any("max 12" in e for e in pf(ep).errors)


def test_talk_shot_needs_exactly_one_onscreen_speaker():
    ep = episode()
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    talk["dialogue"] = []
    assert any("no onscreen line" in e for e in pf(ep).errors)
    talk["dialogue"] = [{"speaker": "mara", "line": "Hi.", "start": 0.2},
                        {"speaker": "ellis", "line": "No.", "start": 1.0}]
    assert any("onscreen speakers" in e for e in pf(ep).errors)


def test_offscreen_line_in_talk_shot_does_not_count_as_speaker():
    ep = episode()
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    talk["dialogue"] = [{"speaker": "mara", "line": "Hi.", "start": 0.2},
                        {"speaker": "warden", "line": "No.", "start": 1.0, "delivery": "phone"}]
    assert not any("onscreen speakers" in e for e in pf(ep).errors)


def test_total_duration_far_from_target_is_error_near_is_warning():
    ep = episode()
    ep["target_seconds"] = sum(s["duration"] for s in ep["shots"]) + 4
    rep = pf(ep)
    assert rep.ok and any("from target_seconds" in w for w in rep.warnings)
    ep["target_seconds"] += 5
    assert any("from target_seconds" in e for e in pf(ep).errors)


def test_long_image_prompt_warns_not_errors():
    ep = episode()
    ep["shots"][1]["image_prompt"] = " ".join(["word"] * 200)
    rep = pf(ep)
    assert rep.ok and any("image_prompt" in w for w in rep.warnings)


def test_missing_ref_file_is_error_and_empty_refs_warn(ep_dir):
    paths = core.episode_paths(ep_dir)
    bible = core.load_bible(paths.bible)
    ep = core.load_episode(ep_dir)
    rep = preflight.preflight(ep, paths.root, bible)
    assert any("no approved reference images" in w for w in rep.warnings)
    bible = copy.deepcopy(bible)
    bible["characters"][0]["refs"] = ["series/room-12/refs/nope.png"]
    rep = preflight.preflight(ep, paths.root, bible)
    assert any("missing file" in e for e in rep.errors)


def test_cli_exit_codes(ep_dir, capsys):
    assert preflight.main([str(ep_dir)]) == 0
    assert "preflight OK" in capsys.readouterr().out
    data = json.loads((ep_dir / "episode.json").read_text())
    data["shots"][0]["duration"] = 6.0
    (ep_dir / "episode.json").write_text(json.dumps(data))
    assert preflight.main([str(ep_dir)]) == 1


# ---------------------------------------------------------------- approvals
def test_gate_needs_approval_then_goes_stale_when_episode_changes(ep_dir):
    with pytest.raises(core.StudioError, match="has not been approved"):
        approvals.require_approval(ep_dir, "animatic")
    assert approvals.require_approval(ep_dir, "animatic", unlocked=True) == "draft"
    approvals.approve(ep_dir, "animatic", "owner", reasons=["wanted episode 2"], today="2026-12-08")
    assert approvals.require_approval(ep_dir, "animatic") == "approved"
    data = json.loads((ep_dir / "episode.json").read_text())
    data["title"] = "Changed"
    (ep_dir / "episode.json").write_text(json.dumps(data))
    assert approvals.approval_status(ep_dir, "animatic") == "stale"
    with pytest.raises(core.StudioError, match="older episode.json"):
        approvals.require_approval(ep_dir, "animatic")


def test_revoke_and_unknown_gate_and_blank_reviewer(ep_dir):
    approvals.approve(ep_dir, "script", "owner")
    approvals.revoke(ep_dir, "script", "owner", "rewrite act 2")
    assert approvals.approval_status(ep_dir, "script") == "missing"
    with pytest.raises(core.StudioError, match="unknown gate"):
        approvals.approve(ep_dir, "vibes", "owner")
    with pytest.raises(core.StudioError, match="reviewer"):
        approvals.approve(ep_dir, "script", "  ")


def test_log_is_append_only_jsonl(ep_dir):
    approvals.approve(ep_dir, "script", "owner")
    approvals.approve(ep_dir, "animatic", "owner")
    lines = (ep_dir / "approvals.jsonl").read_text().splitlines()
    assert [json.loads(x)["gate"] for x in lines] == ["script", "animatic"]


# ---------------------------------------------------------------- locks
def make_take(ep_dir, name="s01_v1.mp4", stage="motion", data=b"clip"):
    d = core.episode_paths(ep_dir).work(stage)
    d.mkdir(parents=True, exist_ok=True)
    (d / name).write_bytes(data)
    return d / name


def test_lock_records_hash_makes_read_only_and_detects_change(ep_dir):
    f = make_take(ep_dir)
    entry = approvals.lock_take(ep_dir, "motion", "s01", "s01_v1.mp4", "best face", reviewer="owner")
    assert entry["sha256"] == approvals.sha256_file(f) and approvals.is_locked(ep_dir, "motion", "s01")
    assert not (f.stat().st_mode & 0o222)
    assert approvals.verify_locks(ep_dir) == []
    f.chmod(0o644)
    f.write_bytes(b"tampered")
    assert any("changed since it was locked" in p for p in approvals.verify_locks(ep_dir))


def test_cannot_lock_a_second_file_until_unlocked_and_unlock_is_logged(ep_dir):
    make_take(ep_dir, "s01_v1.mp4")
    make_take(ep_dir, "s01_v2.mp4", data=b"other")
    approvals.lock_take(ep_dir, "motion", "s01", "s01_v1.mp4", "best", reviewer="owner")
    with pytest.raises(core.StudioError, match="already locked"):
        approvals.lock_take(ep_dir, "motion", "s01", "s01_v2.mp4", "better", reviewer="owner")
    approvals.unlock_take(ep_dir, "motion", "s01", "found a better take", reviewer="owner")
    assert not approvals.is_locked(ep_dir, "motion", "s01")
    assert (core.episode_paths(ep_dir).work("motion") / "s01_v1.mp4").exists()
    events = [r["event"] for r in approvals.read_log(ep_dir)]
    assert events == ["lock", "unlock"]
    approvals.lock_take(ep_dir, "motion", "s01", "s01_v2.mp4", "better", reviewer="owner")


def test_lock_missing_file_and_unlock_unlocked(ep_dir):
    with pytest.raises(core.StudioError, match="does not exist"):
        approvals.lock_take(ep_dir, "motion", "s01", "nope.mp4", "x", reviewer="owner")
    with pytest.raises(core.StudioError, match="not locked"):
        approvals.unlock_take(ep_dir, "motion", "s01", "x", reviewer="owner")


def test_next_version_never_reuses_a_name(ep_dir):
    assert approvals.next_version(ep_dir, "motion", "s01") == "s01_v1"
    make_take(ep_dir, "s01_v1.mp4")
    make_take(ep_dir, "s01_v3.mp4")
    assert approvals.next_version(ep_dir, "motion", "s01") == "s01_v2"
    make_take(ep_dir, "s01_v2.mp4")
    assert approvals.next_version(ep_dir, "motion", "s01") == "s01_v4"


# ---------------------------------------------------------------- approvals CLI
def test_cli_approve_status_log(ep_dir, capsys):
    assert approvals.main(["status", str(ep_dir)]) == 0
    assert "animatic    missing" in capsys.readouterr().out
    assert approvals.main(["approve", str(ep_dir), "animatic", "--reviewer", "owner", "--reason", "pacing works"]) == 0
    assert approvals.approval_status(ep_dir, "animatic") == "approved"
    assert approvals.main(["revoke", str(ep_dir), "animatic", "--reviewer", "owner", "--reason", "rewrite"]) == 0
    assert approvals.approval_status(ep_dir, "animatic") == "missing"
    assert approvals.main(["log", str(ep_dir)]) == 0
    assert capsys.readouterr().out.count("\n") >= 3


def test_cli_rejects_blank_reviewer(ep_dir, capsys):
    assert approvals.main(["approve", str(ep_dir), "script", "--reviewer", " "]) == 1


# ---------------------------------------------------------------- animatic
def test_animatic_segments_caption_only_while_spoken():
    from studio import animatic
    shot = {"duration": 5.0, "dialogue": [{"start": 1.0, "line": "a"}, {"start": 3.0, "line": "b"}]}
    segs = animatic.segments(shot, [1.0, 1.5])
    assert [(round(a, 2), round(b, 2), ln and ln["line"]) for a, b, ln in segs] == [
        (0.0, 1.0, None), (1.0, 2.15, "a"), (2.15, 3.0, None), (3.0, 4.65, "b"), (4.65, 5.0, None)]
    assert abs(sum(b - a for a, b, _ in segs) - 5.0) < 1e-9


def test_animatic_segments_clip_to_shot_and_handle_no_dialogue():
    from studio import animatic
    assert animatic.segments({"duration": 2.0, "dialogue": []}, []) == [(0.0, 2.0, None)]
    segs = animatic.segments({"duration": 2.0, "dialogue": [{"start": 1.5, "line": "x"}]}, [3.0])
    assert segs[-1][1] == 2.0 and segs[-1][2]["line"] == "x"


def test_animatic_refuses_episode_that_fails_preflight(ep_dir):
    from studio import animatic
    data = json.loads((ep_dir / "episode.json").read_text())
    data["shots"][0]["duration"] = 6.0
    (ep_dir / "episode.json").write_text(json.dumps(data))
    with pytest.raises(core.StudioError, match="preflight failed"):
        animatic.build_animatic(ep_dir, voices=False)


# ---------------------------------------------------------------- voice pack
def make_wav(path, seconds, rate=8000):
    import wave
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(b"\x00\x00" * int(rate * seconds))


def test_voice_pack_lists_characters_lines_and_budgets(ep_dir):
    from studio import voice_pack
    pack = voice_pack.build_pack([ep_dir])
    assert set(pack["characters"]) >= {"mara", "ellis"}
    assert pack["characters"]["mara"]["design"]
    ep = core.load_episode(ep_dir)
    n = sum(len(s.get("dialogue", [])) for s in ep["shots"])
    assert len(pack["lines"]) == n and len({l["id"] for l in pack["lines"]}) == n
    first = pack["lines"][0]
    assert first["max_spoken_s"] == round(first["shot_duration"] - first["start"] - preflight.TAIL_S, 2)
    assert all(l["post"] in (None, "phone") for l in pack["lines"])


def test_voice_pack_check_flags_overrun_and_missing(tmp_path):
    from studio import voice_pack
    pack = {"lines": [{"id": f"e01_s0{i}_0", "text": "t", "max_spoken_s": 2.0 + i} for i in range(3)]}
    a, b, c = pack["lines"]
    wavs = tmp_path / "wavs"
    wavs.mkdir()
    make_wav(wavs / f"{a['id']}.wav", max(a["max_spoken_s"] - 0.2, 0.1))
    make_wav(wavs / f"{b['id']}.wav", b["max_spoken_s"] + 0.5)
    res = voice_pack.check_takes(pack, wavs)
    assert a["id"] in res["ok"]
    assert [o["id"] for o in res["overruns"]] == [b["id"]]
    assert c["id"] in res["missing"]


def test_voice_pack_cli_writes_file(ep_dir, tmp_path, capsys):
    from studio import voice_pack
    out = tmp_path / "pack.json"
    assert voice_pack.main([str(ep_dir), "--out", str(out)]) == 0
    assert json.loads(out.read_text())["series"] == "room-12"
    assert voice_pack.main(["--check", str(out)]) == 2


# ---------------------------------------------------------------- GPU voice test script (selection logic only)
def _load_voice_script():
    import importlib.util
    spec = importlib.util.spec_from_file_location("voice_test_qwen3", Path(__file__).resolve().parents[2] / "scripts" / "voice_test_qwen3.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_voice_script_selects_round_robin_and_builds_instruct():
    m = _load_voice_script()
    pack = {"characters": {"a": {"design": "Female, low voice."}, "b": {"design": "Male, tired."}},
            "lines": [{"id": "1", "speaker": "a", "emotion": "cold fury", "post": None}, {"id": "2", "speaker": "a", "emotion": "", "post": None},
                      {"id": "3", "speaker": "b", "emotion": "flat", "post": "phone"}, {"id": "4", "speaker": "b", "emotion": "calm", "post": None}]}
    assert [l["id"] for l in m.select_lines(pack, limit=3)] == ["1", "3", "2"]
    assert [l["id"] for l in m.select_lines(pack, ids=["4"])] == ["4"]
    assert len(m.select_lines(pack)) == 4
    assert m.instruct_for(pack, pack["lines"][0]) == "Female, low voice. Speak in a cold fury tone."
    assert m.instruct_for(pack, pack["lines"][1]) == "Female, low voice."
    assert m.reference_line(pack, "b")["id"] == "4"      # skips the phone-recording line
    with pytest.raises(SystemExit):
        m.select_lines(pack, ids=["nope"])


# ---------------------------------------------------------------- fit shot durations to real voices
def test_fit_durations_lengthens_only_and_flags_lines_that_need_more_than_one_clip(tmp_path):
    from studio import voice_pack
    pack = {"series": "room-12", "lines": [
        {"id": "e01_s01_0", "episode": 1, "shot": "s01", "start": 0.2, "shot_duration": 3.0, "text": "a"},
        {"id": "e01_s02_0", "episode": 1, "shot": "s02", "start": 0.3, "shot_duration": 4.0, "text": "b"},
        {"id": "e01_s03_0", "episode": 1, "shot": "s03", "start": 0.3, "shot_duration": 3.0, "text": "c"},
        {"id": "e01_s04_0", "episode": 1, "shot": "s04", "start": 0.3, "shot_duration": 3.0, "text": "d"}]}
    make_wav(tmp_path / "e01_s01_0.wav", 3.0)    # needs 0.2+3.0+0.3 = 3.5 -> lengthen to 3.5
    make_wav(tmp_path / "e01_s02_0.wav", 1.0)    # fits 4.0: never shortened
    make_wav(tmp_path / "e01_s03_0.wav", 5.5)    # needs 6.1 s: more than one Wan clip
    res = voice_pack.fit_durations(pack, tmp_path)
    assert res["changes"] == [{"episode": 1, "shot": "s01", "old": 3.0, "new": 3.5}]
    assert [t["id"] for t in res["too_long"]] == ["e01_s03_0"]
    assert res["missing"] == ["e01_s04_0"]


def test_apply_changes_edits_only_the_named_durations(ep_dir):
    from studio import voice_pack
    root = ep_dir.parent.parent.parent
    (root / "episodes" / "room-12" / "e01").mkdir(parents=True)
    shutil.copy(FIX / "episode.json", root / "episodes" / "room-12" / "e01" / "episode.json")
    ep = json.loads((FIX / "episode.json").read_text())
    first = ep["shots"][0]
    done = voice_pack.apply_changes("room-12", [{"episode": 1, "shot": first["id"], "old": first["duration"], "new": 5.0}], root)
    after = json.loads((root / "episodes" / "room-12" / "e01" / "episode.json").read_text())
    assert after["shots"][0]["duration"] == 5.0 and len(done) == 1
    assert after["shots"][1:] == ep["shots"][1:]


# ---------------------------------------------------------------- one-command GPU driver (dry run only: no network)
def _n7(*args, **env):
    import os, subprocess
    root = Path(__file__).resolve().parents[2]
    r = subprocess.run(["bash", str(root / "setup" / "gpu" / "n7.sh"), *args], capture_output=True, text=True,
                       env={**os.environ, "DRY": "1", "GPU_USER": "tester", **env}, cwd=root)
    r.stdout = r.stdout.replace("\\ ", " ")           # the dry run prints shell-escaped commands
    return r


def test_n7_driver_dry_run_plans_the_whole_voice_job_without_touching_the_network():
    r = _n7("voices")
    assert r.returncode == 0, r.stderr
    out = r.stdout
    for step in ("studio.voice_pack", "sync.sh code n7", "voice_test_qwen3.py", "--mode clone", "rsync -a", "DRY run: stopping here"):
        assert step in out, step
    assert "tester@nst-n7" in out
    assert "ControlMaster=auto" in out                    # one password per session, not one per command


def test_n7_driver_passes_mode_and_extra_args_and_rejects_unknown_commands():
    r = _n7("voices", MODE="both", ARGS="--lines e01_s01_0")
    assert "--mode both" in r.stdout and "--lines e01_s01_0" in r.stdout
    assert _n7("nonsense").returncode == 2
