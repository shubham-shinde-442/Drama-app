"""Core tests: run on the Mac, no GPU, no network.  .venv-studio/bin/python -m pytest studio/tests -q"""
import copy
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from studio import core, run, schema

FIX = Path(__file__).parent / "fixtures"
REPO = Path(__file__).resolve().parents[2]


def load(name):
    return json.loads((FIX / name).read_text())


@pytest.fixture
def ep_dir(tmp_path):
    """A throwaway repo layout: series/room-12/bible.json + episodes/room-12/ep01/episode.json."""
    (tmp_path / "series" / "room-12").mkdir(parents=True)
    shutil.copy(FIX / "bible.json", tmp_path / "series" / "room-12" / "bible.json")
    ep = tmp_path / "episodes" / "room-12" / "ep01"
    ep.mkdir(parents=True)
    shutil.copy(FIX / "episode.json", ep / "episode.json")
    return ep


# ------------------------------------------------------------- validator
def test_contract_example_is_valid():
    bible = load("bible.json")
    assert schema.validate_bible(bible).errors == []
    rep = schema.validate_episode(load("episode.json"), bible)
    assert rep.errors == [], rep.errors


@pytest.mark.parametrize("bad_id", ["s1", "S01", "s001", "shot1", "s01AB", 1])
def test_rejects_bad_shot_id(bad_id):
    ep = load("episode.json")
    ep["shots"][0]["id"] = bad_id
    errs = schema.validate_episode(ep).errors
    assert any("shots[0].id" in e for e in errs), errs


def test_rejects_duplicate_shot_id():
    ep = load("episode.json")
    ep["shots"][1]["id"] = "s01"
    assert any("duplicate shot id" in e for e in schema.validate_episode(ep).errors)


def test_rejects_bad_kind():
    ep = load("episode.json")
    ep["shots"][0]["kind"] = "speak"
    errs = schema.validate_episode(ep).errors
    assert any(".kind: must be one of 'silent', 'talk'" in e for e in errs), errs


def test_rejects_missing_refs_to_bible():
    ep, bible = load("episode.json"), load("bible.json")
    ep["shots"][0]["characters"] = ["nobody"]
    ep["shots"][1]["location"] = "moon"
    ep["shots"][0]["dialogue"][0]["speaker"] = "ghost"
    errs = schema.validate_episode(ep, bible).errors
    assert any("'nobody' is not a character id" in e for e in errs)
    assert any("'moon' is not a location id" in e for e in errs)
    assert any("'ghost' is not a character id" in e for e in errs)


def test_rejects_missing_and_unknown_keys():
    ep = load("episode.json")
    del ep["shots"][1]["image_prompt"]
    ep["shots"][1]["colour"] = "red"
    ep["shots"][1]["x_comment"] = "extensions are fine"
    errs = schema.validate_episode(ep).errors
    assert any("missing required key 'image_prompt'" in e for e in errs)
    assert any("unknown key 'colour'" in e for e in errs)
    assert not any("x_comment" in e for e in errs)


def test_talk_shot_rules():
    ep = load("episode.json")
    ep["shots"][0]["dialogue"] = []
    assert any("talk shot needs at least one dialogue line" in e for e in schema.validate_episode(ep).errors)
    ep = load("episode.json")
    ep["shots"][0]["dialogue"][0]["start"] = 9.0
    assert any("not inside the shot" in e for e in schema.validate_episode(ep).errors)


def test_rejects_wrong_schema_version_and_bad_bible():
    ep = load("episode.json")
    ep["schema"] = 2
    assert any("episode.schema: must be 3" in e for e in schema.validate_episode(ep).errors)
    bible = load("bible.json")
    bible["characters"][1]["id"] = "mara"
    del bible["characters"][0]["voice"]["engine"]
    errs = schema.validate_bible(bible).errors
    assert any("duplicate id 'mara'" in e for e in errs)
    assert any("voice: missing required key 'engine'" in e for e in errs)


def test_load_episode_raises_with_clear_message(ep_dir):
    data = json.loads((ep_dir / "episode.json").read_text())
    data["shots"][0]["characters"] = ["nobody"]
    (ep_dir / "episode.json").write_text(json.dumps(data))
    with pytest.raises(core.ValidationError) as ei:
        core.load_episode(ep_dir)
    assert "'nobody' is not a character id" in str(ei.value)
    assert "episode.json is invalid" in str(ei.value)


def test_load_episode_series_must_match_folder(ep_dir, tmp_path):
    other = tmp_path / "episodes" / "other" / "ep01"
    other.mkdir(parents=True)
    shutil.copy(ep_dir / "episode.json", other / "episode.json")
    with pytest.raises(core.ValidationError, match="does not match the folder name"):
        core.load_episode(other, with_bible=False)


def test_bad_json_message(ep_dir):
    (ep_dir / "episode.json").write_text("{ nope")
    with pytest.raises(core.StudioError, match="not valid JSON"):
        core.load_episode(ep_dir)


# ------------------------------------------------------------- shots, paths
def test_select_shots(ep_dir):
    ep = core.load_episode(ep_dir)
    assert [s["id"] for s in core.select_shots(ep)] == ["s01", "s02a"]
    assert [s["id"] for s in core.select_shots(ep, kind="talk")] == ["s01"]
    assert [s["id"] for s in core.select_shots(ep, ["s02a"])] == ["s02a"]
    with pytest.raises(core.StudioError, match="unknown shot id"):
        core.select_shots(ep, ["s99"])
    assert core.parse_shots_arg(" s01, s02a ,") == ["s01", "s02a"]


def test_paths(ep_dir, tmp_path):
    p = core.episode_paths(ep_dir)
    assert p.series_id == "room-12"
    assert p.bible == tmp_path.resolve() / "series" / "room-12" / "bible.json"
    assert p.manifest("keyframes") == ep_dir.resolve() / "work" / "keyframes" / "manifest.json"
    with pytest.raises(core.StudioError, match="unknown stage"):
        p.work("nope")
    with pytest.raises(core.StudioError, match="episodes/<series>/<ep>"):
        core.episode_paths(tmp_path)


# ------------------------------------------------------------- manifest + picks
def test_atomic_write_leaves_no_temp_and_keeps_old_on_failure(tmp_path):
    f = tmp_path / "m.json"
    core.atomic_write_json(f, {"a": 1})
    assert json.loads(f.read_text()) == {"a": 1}
    with pytest.raises(TypeError):
        core.atomic_write_json(f, {"bad": object()})  # not serialisable, fails mid-write
    assert json.loads(f.read_text()) == {"a": 1}       # old content intact
    assert [x.name for x in tmp_path.iterdir()] == ["m.json"]  # no temp files left


def test_manifest_roundtrip(ep_dir):
    e1 = core.manifest_entry("s01_v1.png", "org/model@abc123", 1, {"steps": 4}, 12.345, 0.81)
    core.add_manifest_entry(ep_dir, "keyframes", "s01", e1)
    core.add_manifest_entry(ep_dir, "keyframes", "s01", core.manifest_entry("s01_v2.png", "org/model@abc123", 2))
    core.add_manifest_entry(ep_dir, "keyframes", "s01", {**e1, "score": 0.9})  # replace same file
    m = core.read_manifest(ep_dir, "keyframes")
    assert [r["file"] for r in m["s01"]] == ["s01_v1.png", "s01_v2.png"]
    assert m["s01"][0]["score"] == 0.9 and m["s01"][0]["took_s"] == 12.35
    assert core.read_manifest(ep_dir, "motion") == {}


def test_output_done_and_picks(ep_dir):
    work = core.episode_paths(ep_dir).work("keyframes")
    work.mkdir(parents=True)
    assert not core.output_done(ep_dir, "keyframes", "s01_v1.png")
    (work / "s01_v1.png").write_bytes(b"x")
    assert core.output_done(ep_dir, "keyframes", "s01_v1.png")
    assert not core.output_done(ep_dir, "keyframes", "s01_v1.png", force=True)
    assert core.get_pick(ep_dir, "keyframes", "s01") is None
    with pytest.raises(core.StudioError, match="owner must choose"):
        core.get_pick(ep_dir, "keyframes", "s01", required=True)
    core.set_pick(ep_dir, "keyframes", "s01", "s01_v1.png")
    assert core.get_pick(ep_dir, "keyframes", "s01") == work / "s01_v1.png"
    with pytest.raises(core.StudioError, match="does not exist"):
        core.set_pick(ep_dir, "keyframes", "s01", "s01_v9.png")


# ------------------------------------------------------------- GPUJob + ComfyUI helpers (offline)
def test_gpujob():
    j = core.GPUJob("keyframes", "s01", ["s01_v1.png"], host="n6", model="m@rev", seed=1, workflow="kf")
    assert j.to_dict()["outputs"] == ["s01_v1.png"]
    assert "[RUN] keyframes s01 host=n6" in j.describe()
    with pytest.raises(core.StudioError):
        core.GPUJob("nope", None, [])


def test_substitute_and_prompt_id():
    wf = {"3": {"class_type": "KSampler", "inputs": {"seed": 0, "steps": 20}},
          "6": {"class_type": "CLIPTextEncode", "inputs": {"text": ""}, "_meta": {"title": "Positive"}}}
    out = core.substitute(wf, {"3.seed": 42, "@Positive.text": "a key"})
    assert out["3"]["inputs"]["seed"] == 42 and out["6"]["inputs"]["text"] == "a key"
    assert wf["3"]["inputs"]["seed"] == 0  # original untouched
    for bad in ({"3.sed": 1}, {"9.seed": 1}, {"@Nope.text": 1}, {"seed": 1}):
        with pytest.raises(core.ComfyError):
            core.substitute(wf, bad)
    a, b = core.job_prompt_id("room-12", 1, "keyframes", "s01", 1), core.job_prompt_id("room-12", 1, "keyframes", "s01", 2)
    assert a == core.job_prompt_id("room-12", 1, "keyframes", "s01", 1) and a != b


def test_comfy_output_files_and_url(monkeypatch):
    entry = {"outputs": {"9": {"images": [{"filename": "a.png", "subfolder": "", "type": "output"},
                                          {"filename": "p.png", "subfolder": "", "type": "temp"}]},
                         "12": {"gifs": [{"filename": "c.mp4", "subfolder": "x", "type": "output"}]}}}
    assert [f["filename"] for f in core.ComfyClient.output_files(entry)] == ["a.png", "c.mp4"]
    assert core.comfy_url("local") == "http://127.0.0.1:8188"
    monkeypatch.setenv("STUDIO_COMFY_URL_N6", "http://127.0.0.1:9999/")
    assert core.comfy_url("n6") == "http://127.0.0.1:9999"
    with pytest.raises(core.StudioError):
        core.comfy_url("n9")


def test_comfy_unreachable_gives_clear_error():
    c = core.ComfyClient("http://127.0.0.1:9", timeout=1, retries=0)
    with pytest.raises(core.ComfyError, match="cannot reach ComfyUI"):
        c.system_stats()


# ------------------------------------------------------------- run.py
def test_run_dry_run_with_no_stages_built(ep_dir, capsys):
    rc = run.main(["--episode", str(ep_dir), "--stages", "voices,interpolate", "--host", "n6", "--dry-run", "--json"])
    out = json.loads(capsys.readouterr().out)
    assert rc == 0
    assert [(r["stage"], r["status"]) for r in out] == [("voices", "stage not built"), ("interpolate", "stage not built")]


def test_run_rejects_bad_input(ep_dir):
    assert run.main(["--episode", str(ep_dir), "--stages", "nope", "--dry-run"]) == 2
    assert run.main(["--episode", str(ep_dir), "--stages", "keyframes", "--shots", "s99", "--dry-run"]) == 2


def test_run_calls_a_built_stage(ep_dir, monkeypatch, capsys):
    import types
    calls = {}

    def fake_run(episode_dir, shots, *, dry_run, force=False):
        calls.update(dir=episode_dir, shots=shots, dry_run=dry_run, force=force)
        return {"jobs": [core.GPUJob("keyframes", "s01", ["s01_v1.png"], host=core.current_host()).to_dict()]}

    monkeypatch.setitem(sys.modules, "studio.stages.keyframes", types.SimpleNamespace(run=fake_run))
    rc = run.main(["--episode", str(ep_dir), "--stages", "keyframes", "--shots", "s01", "--host", "n6", "--dry-run"])
    assert rc == 0 and calls["shots"] == ["s01"] and calls["dry_run"] is True
    assert "[RUN] keyframes s01 host=n6" in capsys.readouterr().out


def test_run_as_module_subprocess(ep_dir):
    r = subprocess.run([sys.executable, "-m", "studio.run", "--episode", str(ep_dir), "--stages", "all", "--dry-run"],
                       cwd=REPO, capture_output=True, text=True, env={**os.environ, "PYTHONPATH": str(REPO)})
    assert r.returncode == 0, r.stderr
    assert "stage not built" in r.stdout


def test_bible_story_fields_are_warnings_not_errors():
    bible = load("bible.json")
    bible["logline"] = "A key, a room, a lie."
    bible["characters"][0]["want"] = "the truth"
    bible["palette"] = {"shadow": "#1a1016", "accent": "#ff4f9a"}
    rep = schema.validate_bible(bible)
    assert rep.errors == [], rep.errors
    assert any("unknown key 'want'" in w for w in rep.warnings)
    del bible["characters"][0]["voice"]
    assert any("missing required key 'voice'" in e for e in schema.validate_bible(bible).errors)


def test_dialogue_delivery_field():
    from studio.schema import validate_episode
    ep = json.loads((FIX / "episode.json").read_text())
    bible = json.loads((FIX / "bible.json").read_text())
    talk = next(s for s in ep["shots"] if s["kind"] == "talk")
    others = [c["id"] for c in bible["characters"] if c["id"] not in talk["characters"]]
    line = dict(talk["dialogue"][0])
    line.update(delivery="phone", speaker=others[0] if others else line["speaker"])
    talk["dialogue"].append(line)
    assert validate_episode(ep, bible).ok, validate_episode(ep, bible).errors
    line["delivery"] = "whisper"
    assert not validate_episode(ep, bible).ok
