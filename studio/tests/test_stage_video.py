"""keyframes + motion stages and their workflows/model list: no GPU, no ML libraries, no network."""
import json
import re
import shutil
from pathlib import Path

import pytest

from studio import core
from studio.stages import keyframes, motion, refs, upscale

REPO = Path(__file__).resolve().parents[2]
FROZEN = REPO / "studio" / "tests" / "fixtures" / "pilot_v1_episode.json"      # the 20-shot pilot (v1), frozen so these tests do not follow script rewrites


def _frozen_pilot():
    import tempfile
    root = Path(tempfile.mkdtemp(prefix="studio-pilot-"))
    (root / "series" / "room-12").mkdir(parents=True)
    shutil.copy(REPO / "series" / "room-12" / "bible.json", root / "series" / "room-12" / "bible.json")
    ep = root / "episodes" / "room-12" / "e01"
    ep.mkdir(parents=True)
    shutil.copy(FROZEN, ep / "episode.json")
    return ep


PILOT = _frozen_pilot()


@pytest.fixture
def ep_dir(tmp_path):
    (tmp_path / "series" / "room-12").mkdir(parents=True)
    shutil.copy(REPO / "series" / "room-12" / "bible.json", tmp_path / "series" / "room-12" / "bible.json")
    ep = tmp_path / "episodes" / "room-12" / "e01"
    ep.mkdir(parents=True)
    shutil.copy(PILOT / "episode.json", ep / "episode.json")
    return ep


# ---------------------------------------------------------------- keyframes
def test_keyframes_dry_run_lists_variants_with_distinct_seeds():
    res = keyframes.run(PILOT, ["s01", "s11"], dry_run=True, variants=3)
    names = [j["outputs"][0] for j in res["jobs"]]
    assert names == ["s01_v1.png", "s01_v2.png", "s01_v3.png", "s11_v1.png", "s11_v2.png", "s11_v3.png"]
    assert len({j["seed"] for j in res["jobs"]}) == 6
    assert all(j["workflow"] == "keyframes_zimage" and j["stage"] == "keyframes" for j in res["jobs"])


def _finish(ep_dir, stage, job, content=b"x"):
    """Pretend the job ran: write its output and a manifest entry carrying the job's fingerprint."""
    from studio.stages import _comfy
    d = core.episode_paths(ep_dir).work(stage)
    d.mkdir(parents=True, exist_ok=True)
    (d / job.outputs[0]).write_bytes(content)
    core.add_manifest_entry(ep_dir, stage, job.shot, core.manifest_entry(job.outputs[0], job.model, job.seed, {}, fingerprint=_comfy.fingerprint(job)))


def test_keyframes_resume_skips_only_unchanged_outputs_and_force_redoes(ep_dir):
    first = keyframes.plan(ep_dir, ["s01"], variants=2)[0]
    assert not first.skip                                                       # nothing made yet
    _finish(ep_dir, "keyframes", first)
    jobs = {j.outputs[0]: j for j in keyframes.plan(ep_dir, ["s01"], variants=2)}
    assert jobs["s01_v1.png"].skip and not jobs["s01_v2.png"].skip
    assert not {j.outputs[0]: j for j in keyframes.plan(ep_dir, ["s01"], variants=2, force=True)}["s01_v1.png"].skip


def test_an_edited_prompt_makes_an_existing_output_stale(ep_dir):
    _finish(ep_dir, "keyframes", keyframes.plan(ep_dir, ["s01"], variants=1)[0])
    data = json.loads((ep_dir / "episode.json").read_text())
    data["shots"][0]["image_prompt"] += " Rain on her face."
    (ep_dir / "episode.json").write_text(json.dumps(data))
    job = keyframes.plan(ep_dir, ["s01"], variants=1)[0]
    assert not job.skip and "inputs changed" in job.note


def test_a_file_that_exists_without_a_manifest_entry_is_not_trusted(ep_dir):
    out = core.episode_paths(ep_dir).work("keyframes")
    out.mkdir(parents=True)
    (out / "s01_v1.png").write_bytes(b"png")
    assert not keyframes.plan(ep_dir, ["s01"], variants=1)[0].skip


def test_replacing_the_keyframe_makes_the_clip_stale_the_bug_the_identity_test_found(ep_dir):
    kf = core.episode_paths(ep_dir).work("keyframes")
    kf.mkdir(parents=True)
    (kf / "s03_qe_v1.png").write_bytes(b"face A")
    clip = motion.plan(ep_dir, ["s03"], auto_pick=True, keyframes="qe")[0]
    assert clip.outputs == ["s03_lora4_qe_v1.mp4"]                            # the name says which keyframe family it came from
    _finish(ep_dir, "motion", clip, b"mp4")
    assert motion.plan(ep_dir, ["s03"], auto_pick=True, keyframes="qe")[0].skip
    (kf / "s03_qe_v1.png").write_bytes(b"face B")                              # a different keyframe under the same name
    assert not motion.plan(ep_dir, ["s03"], auto_pick=True, keyframes="qe")[0].skip


def test_upscale_output_name_follows_the_clip_and_goes_stale_with_it(ep_dir):
    md = core.episode_paths(ep_dir).work("motion")
    md.mkdir(parents=True)
    (md / "s03_lora4_qe_v1.mp4").write_bytes(b"clip A")
    job = upscale.plan(ep_dir, ["s03"], auto_pick="lora4_qe")[0]
    assert job.outputs == ["s03_lora4_qe_v1_up.mp4"]
    _finish(ep_dir, "upscale", job, b"up")
    assert upscale.plan(ep_dir, ["s03"], auto_pick="lora4_qe")[0].skip
    (md / "s03_lora4_qe_v1.mp4").write_bytes(b"clip B")
    assert not upscale.plan(ep_dir, ["s03"], auto_pick="lora4_qe")[0].skip


def test_a_hidden_face_character_gets_a_hooded_figure_portrait_not_a_face():
    bible = core.load_bible(REPO / "series" / "room-12" / "bible.json")
    chars = {c["id"]: c for c in bible["characters"]}
    jonah, mara = refs.prompt_for(chars["jonah"]), refs.prompt_for(chars["mara"])
    assert refs.face_hidden(chars["jonah"]) and not refs.face_hidden(chars["mara"])
    assert "completely hidden in black shadow" in jonah and "looking at the camera" not in jonah
    assert "looking at the camera" in mara


def test_keyframes_unknown_shot_is_a_clear_error():
    with pytest.raises(core.StudioError, match="unknown shot"):
        keyframes.run(PILOT, ["s99"], dry_run=True)


# ---------------------------------------------------------------- motion
def test_motion_needs_an_owner_pick_unless_auto_pick(ep_dir):
    with pytest.raises(core.StudioError, match="no pick"):
        motion.plan(ep_dir, ["s03"])
    jobs = motion.plan(ep_dir, ["s03"], auto_pick=True)
    assert jobs[0].inputs["keyframe"].endswith("work/keyframes/s03_v1.png") and jobs[0].inputs["auto_picked"]


def test_motion_dry_run_flags_a_missing_pick_instead_of_failing(ep_dir):
    res = motion.run(ep_dir, ["s03"], dry_run=True)
    assert res["jobs"][0]["note"] == "needs an owner pick of a keyframe"


def test_studio_run_dry_run_lists_keyframes_and_motion_for_the_pilot(capsys):
    from studio import run
    assert run.main(["--episode", str(PILOT), "--stages", "keyframes,motion", "--shots", "s03", "--dry-run"]) == 0
    out = capsys.readouterr().out
    assert "s03_v1.png" in out and "s03_lora4_v1.mp4" in out
    assert "keyframes  dry-run" in out and "motion     dry-run" in out


def test_motion_uses_the_picked_keyframe(ep_dir):
    kf = core.episode_paths(ep_dir).work("keyframes")
    kf.mkdir(parents=True)
    (kf / "s03_v2.png").write_bytes(b"png")
    core.set_pick(ep_dir, "keyframes", "s03", "s03_v2.png")
    assert motion.plan(ep_dir, ["s03"])[0].inputs["keyframe"].endswith("s03_v2.png")


def test_motion_ab_paths_share_a_seed_and_follow_template_settings():
    jobs = motion.plan(PILOT, ["s11"], paths=("lora4", "nolora"), auto_pick=True)
    by = {j.params["path"]: j for j in jobs}
    assert by["lora4"].seed == by["nolora"].seed
    assert (by["lora4"].params["steps"], by["lora4"].params["cfg"]) == (4, 1.0)
    assert (by["nolora"].params["steps"], by["nolora"].params["cfg"]) == (20, 3.5)
    for j in jobs:
        assert j.params["frames"] == motion.frames_for(3.5) and (j.params["frames"] - 1) % 4 == 0 and j.params["size"] == [480, 832]


def test_motion_only_animates_silent_shots_unless_asked():
    assert all(j.shot not in ("s01", "s02") for j in motion.plan(PILOT, auto_pick=True))     # talk shots
    assert {j.shot for j in motion.plan(PILOT, ["s01"], kinds=("silent", "talk"), auto_pick=True)} == {"s01"}


def test_motion_rejects_unknown_path():
    with pytest.raises(core.StudioError, match="unknown path"):
        motion.plan(PILOT, paths=("fast",), auto_pick=True)


# ---------------------------------------------------------------- workflows and models
def test_every_substitute_key_matches_exactly_one_workflow_input():
    for job in keyframes.plan(PILOT, ["s01"], variants=1):
        core.substitute(core.load_workflow(job.workflow), job.params["substitute"])
    for job in motion.plan(PILOT, ["s11"], paths=("lora4", "nolora"), auto_pick=True):
        values = {**job.params["substitute"], "@Start image.image": "studio/s11_v1.png"}
        wf = core.substitute(core.load_workflow(job.workflow), values)
        assert "{{" not in json.dumps(wf), f"unsubstituted placeholder left in {job.workflow}"


def test_workflows_only_use_core_nodes_and_models_the_download_script_installs():
    script = (REPO / "setup" / "gpu" / "models_video.sh").read_text()
    installed = set(re.findall(r"[|/]([\w.\-]+\.safetensors)\|", script))
    needed = set()
    for name in ("keyframes_zimage", "motion_wan22_lora4", "motion_wan22_nolora", "keyframes_qwenedit_1ref",
                 "keyframes_qwenedit_2ref", "upscale_seedvr2"):
        for node in core.load_workflow(name).values():
            for key in ("unet_name", "clip_name", "vae_name", "lora_name"):
                if key in node["inputs"]:
                    needed.add(node["inputs"][key])
    assert needed and needed <= installed, f"models missing from models_video.sh: {sorted(needed - installed)}"


def test_wan_negative_prompt_file_is_not_empty():
    assert len(motion.negative_prompt()) > 50


# ---------------------------------------------------------------- review page and the n7 driver
def test_review_sheet_links_keyframes_and_clips_with_their_metadata(ep_dir):
    from studio import review_sheet
    kf, mo = core.episode_paths(ep_dir).work("keyframes"), core.episode_paths(ep_dir).work("motion")
    kf.mkdir(parents=True); mo.mkdir(parents=True)
    (kf / "s03_v1.png").write_bytes(b"png"); (mo / "s03_lora4_v1.mp4").write_bytes(b"mp4")
    core.add_manifest_entry(ep_dir, "motion", "s03", core.manifest_entry(
        "s03_lora4_v1.mp4", motion.MODEL, 7301, {"path": "lora4", "steps": 4, "cfg": 1.0}, took_s=71.2))
    page = review_sheet.build(ep_dir).read_text()
    assert "work/keyframes/s03_v1.png" in page and "work/motion/s03_lora4_v1.mp4" in page
    assert "seed 7301" in page and "lora4" in page and "71.2s" in page
    assert "s05" not in page                                           # shots without outputs are left out


def test_review_sheet_without_outputs_says_so(ep_dir):
    from studio import review_sheet
    assert "No keyframes or clips yet" in review_sheet.build(ep_dir).read_text()


def test_n7_videotest_dry_run_plans_download_comfy_and_always_stops_comfy():
    import os, subprocess
    r = subprocess.run(["bash", str(REPO / "setup" / "gpu" / "n7.sh"), "videotest"], capture_output=True, text=True, cwd=REPO,
                       env={**os.environ, "DRY": "1", "GPU_USER": "tester"})
    out = r.stdout.replace("\\ ", " ").replace("\\", "")
    assert r.returncode == 0, r.stderr
    for step in ("models_video.sh all", "start_comfy.sh", "studio.stages.keyframes", "--variants 3",
                 "studio.stages.motion", "--paths lora4,nolora", "--auto-pick", "start_comfy.sh stop"):
        assert step in out, step


# ---------------------------------------------------------------- refs, same-face keyframes, upscale, picks
def test_refs_cover_visible_characters_only_and_use_the_bible_look():
    jobs = refs.plan(PILOT, variants=2)
    assert {j.shot for j in jobs} == {"mara", "ellis", "jonah"}               # warden is voice only
    assert len(jobs) == 6 and len({j.seed for j in jobs}) == 6
    mara = next(j for j in jobs if j.shot == "mara")
    assert "Fictional woman" in mara.inputs["image_prompt"] and "red wool coat" in mara.inputs["image_prompt"]
    assert [j.shot for j in refs.plan(PILOT, ["ellis"], variants=1)] == ["ellis"]


def test_qwenedit_keyframes_use_one_or_two_references_per_shot():
    by = {j.shot: j for j in keyframes.plan(PILOT, ["s01", "s02", "s11"], variants=1, engine="qwenedit", auto_pick_refs=True)}
    assert by["s01"].workflow == "keyframes_qwenedit_1ref" and len(by["s01"].inputs["refs"]) == 1
    assert by["s11"].workflow == "keyframes_qwenedit_2ref" and len(by["s11"].inputs["refs"]) == 2      # mara + jonah
    assert by["s01"].outputs == ["s01_qe_v1.png"] and by["s01"].inputs["refs"][0].endswith("mara_v1.png")
    assert by["s02"].inputs["refs"][0].endswith("ellis_v1.png")
    assert by["s11"].params["substitute"]["@Prompt.prompt"].startswith("Image 1 shows Mara")


def test_qwenedit_needs_a_picked_reference_unless_auto_pick(ep_dir):
    with pytest.raises(core.StudioError, match="no reference picked"):
        keyframes.plan(ep_dir, ["s01"], engine="qwenedit")
    assert keyframes.plan(ep_dir, ["s01"], engine="qwenedit", strict=False) == []          # dry run: nothing to list yet
    rd = core.episode_paths(ep_dir).work("refs")
    rd.mkdir(parents=True)
    (rd / "mara_v3.png").write_bytes(b"png")
    core.set_pick(ep_dir, "refs", "mara", "mara_v3.png")
    assert keyframes.plan(ep_dir, ["s01"], variants=1, engine="qwenedit")[0].inputs["refs"][0].endswith("mara_v3.png")


def test_keyframes_unknown_engine_and_motion_can_use_qe_keyframes():
    with pytest.raises(core.StudioError, match="unknown engine"):
        keyframes.plan(PILOT, engine="sdxl")
    job = motion.plan(PILOT, ["s11"], auto_pick=True, keyframes="qe")[0]
    assert job.inputs["keyframe"].endswith("s11_qe_v1.png")


def test_edit_instruction_states_the_framing():
    text = keyframes.edit_instruction(["Mara"], "a rooftop", "close-up, slow push-in")
    assert "close-up, slow push-in" in text and "not the framing of the reference images" in text


def test_edit_instruction_names_the_references():
    one = keyframes.edit_instruction(["Mara"], "a rooftop at night")
    two = keyframes.edit_instruction(["Mara", "Jonah"], "a rooftop at night")
    assert "Image 1 shows Mara" in one and "Image 2" not in one and "a rooftop at night" in one
    assert "Image 2 shows Jonah" in two and "both people" in two


def test_upscale_plan_auto_pick_pick_and_missing_pick(ep_dir):
    job = upscale.plan(PILOT, ["s11"], auto_pick="lora4")[0]
    assert job.inputs["clip"].endswith("work/motion/s11_lora4_v1.mp4") and job.params["size"] == [1080, 1920]
    with pytest.raises(core.StudioError, match="no pick"):
        upscale.plan(ep_dir, ["s03"])
    assert upscale.run(ep_dir, ["s03"], dry_run=True)["jobs"][0]["note"] == "needs an owner pick of a clip"


def test_substitute_accepts_nested_input_names():
    wf = core.substitute(core.load_workflow("upscale_seedvr2"), {"@Size.resize_type.width": 1080, "@Size.resize_type.height": 1920})
    node = next(n for n in wf.values() if n.get("_meta", {}).get("title") == "Size")
    assert node["inputs"]["resize_type.width"] == 1080 and node["inputs"]["resize_type.height"] == 1920


def test_pick_command_writes_and_lists_picks(ep_dir, capsys):
    from studio import pick
    rd = core.episode_paths(ep_dir).work("refs")
    rd.mkdir(parents=True)
    (rd / "mara_v2.png").write_bytes(b"png")
    assert pick.main([str(ep_dir), "refs", "mara", "mara_v2.png"]) == 0
    assert core.read_picks(ep_dir)["refs"]["mara"] == "mara_v2.png"
    assert pick.main([str(ep_dir), "refs", "mara", "missing.png"]) == 1
    capsys.readouterr()
    assert pick.main([str(ep_dir), "--list"]) == 0 and "mara_v2.png" in capsys.readouterr().out


def test_review_sheet_shows_portraits_picked_marks_and_upscaled_clips(ep_dir):
    from studio import review_sheet
    ep = core.episode_paths(ep_dir)
    for stage, names in (("refs", ["mara_v1.png", "mara_v2.png"]), ("keyframes", ["s03_qe_v1.png"]), ("upscale", ["s03_v1.mp4"])):
        d = ep.work(stage); d.mkdir(parents=True)
        for n in names:
            (d / n).write_bytes(b"x")
    core.set_pick(ep_dir, "refs", "mara", "mara_v2.png")
    page = review_sheet.build(ep_dir).read_text()
    assert "Casting portraits" in page and "mara_v2.png · <b>PICKED</b>" in page and "mara_v1.png</div>" in page
    assert "s03_qe_v1.png" in page and "UPSCALED 1080x1920" in page


def test_n7_identitytest_dry_run_chains_all_four_stages_and_stops_comfy():
    import os, subprocess
    r = subprocess.run(["bash", str(REPO / "setup" / "gpu" / "n7.sh"), "identitytest"], capture_output=True, text=True, cwd=REPO,
                       env={**os.environ, "DRY": "1", "GPU_USER": "tester"})
    out = r.stdout.replace("\\ ", " ").replace("\\", "")
    assert r.returncode == 0, r.stderr
    for step in ("models_video.sh identity", "stages.refs", "stages.keyframes", "--engine qwenedit", "--auto-pick-refs",
                 "stages.motion", "--keyframes qe", "stages.upscale", "--auto-pick latest", "start_comfy.sh stop"):
        assert step in out, step


# ---------------------------------------------------------------- usage, setup, cleanup
def _n7(*args, **env):
    import os, subprocess
    r = subprocess.run(["bash", str(REPO / "setup" / "gpu" / "n7.sh"), *args], capture_output=True, text=True, cwd=REPO,
                       env={**os.environ, "DRY": "1", "GPU_USER": "tester", **env})
    r.stdout = r.stdout.replace("\\ ", " ").replace("\\", "")
    return r


def test_usage_sums_recorded_generation_time(tmp_path):
    from studio import usage
    ep = tmp_path / "episodes" / "room-12" / "e01" / "work"
    for stage, took in (("keyframes", [9, 9]), ("motion", [75, 645])):
        (ep / stage).mkdir(parents=True)
        (ep / stage / "manifest.json").write_text(json.dumps({"s01": [{"file": f"f{i}", "took_s": t} for i, t in enumerate(took)]}))
    vo = tmp_path / "voice_out"
    vo.mkdir()
    (vo / "timing.json").write_text(json.dumps({"peak_vram_gib": 4.2, "timing": [{"gen_s": 1.5}, {"gen_s": 2.5}]}))
    res = usage.collect(tmp_path, vo)
    assert res["keyframes"] == {"outputs": 2, "seconds": 18.0}
    assert res["motion"]["seconds"] == 720.0
    assert res["voices (test)"]["seconds"] == 4.0 and res["voices (test)"]["peak_vram_gib"] == 4.2


def test_n7_setup_dry_run_installs_base_then_voice_environment():
    r = _n7("setup")
    assert r.returncode == 0, r.stderr
    for step in ("sync.sh code n7", "setup_node.sh", "voice_setup.sh"):
        assert step in r.stdout, step


def test_n7_cleanup_dry_run_pulls_first_then_deletes_and_can_keep_models():
    r = _n7("cleanup", "--keep-models")
    assert r.returncode == 0, r.stderr
    pulled, deleted = r.stdout.index("sync.sh pull n7"), r.stdout.index("cleanup.sh --yes --keep-models")
    assert pulled < deleted                                                       # results are copied before anything is deleted
    assert "older ~/gen-* and ~/gen2-* folders" in r.stdout
    assert "cleanup.sh --yes" in _n7("cleanup").stdout and "--keep-models" not in _n7("cleanup").stdout.split("== 4/4")[1]


def test_n7_usage_dry_run_and_cleanup_script_rejects_unknown_flags():
    import subprocess
    assert "studio.usage" in _n7("usage").stdout
    r = subprocess.run(["bash", str(REPO / "setup" / "gpu" / "cleanup.sh"), "--bogus"], capture_output=True, text=True)
    assert r.returncode == 2 and "usage:" in r.stdout


# ---------------------------------------------------------------- expression hold and OLD badges (identity test finding)
def test_shot_emotion_comes_from_the_first_onscreen_line():
    shot = {"kind": "talk", "dialogue": [{"speaker": "x", "line": "a", "emotion": "cold fury", "start": 0.2},
                                          {"speaker": "y", "line": "b", "emotion": "calm", "start": 2.0, "delivery": "phone"}]}
    assert keyframes.shot_emotion(shot) == "cold fury"
    assert keyframes.shot_emotion({"kind": "silent", "dialogue": [{"speaker": "x", "line": "a", "emotion": "calm", "start": 0.1}]}) == ""
    assert keyframes.shot_emotion({"kind": "silent"}) == ""


def test_edit_instruction_tells_the_model_the_expression():
    text = keyframes.edit_instruction(["Mara"], "a rooftop", "close-up", "cold fury")
    assert "expression in this shot: cold fury" in text and "not smiling" in text
    assert "expression" not in keyframes.edit_instruction(["Mara"], "a rooftop", "close-up")


def test_motion_prompt_holds_the_expression_and_the_negative_forbids_smiles():
    job = motion.plan(PILOT, ["s01"], kinds=("talk",), auto_pick=True)[0]                      # s01: "cold fury"
    prompt = job.params["substitute"]["@Prompt.text"]
    assert "stays cold fury throughout, shown subtly" in prompt and "never turns into a smile" in prompt
    assert prompt.startswith("She speaks with cold fury")
    negative = job.params["substitute"]["@Negative.text"]
    assert "smiling" in negative and "exaggerated expression" in negative
    silent = motion.plan(PILOT, ["s03"], auto_pick=True)[0]
    assert "never turns into a smile" not in silent.params["substitute"]["@Prompt.text"]


def test_review_sheet_marks_outputs_made_before_input_tracking(ep_dir):
    from studio import review_sheet
    mo = core.episode_paths(ep_dir).work("motion")
    mo.mkdir(parents=True)
    (mo / "s03_lora4_v1.mp4").write_bytes(b"old"); (mo / "s03_lora4_qe_v1.mp4").write_bytes(b"new")
    core.add_manifest_entry(ep_dir, "motion", "s03", core.manifest_entry("s03_lora4_v1.mp4", "m", 1, {}))                       # no fingerprint
    core.add_manifest_entry(ep_dir, "motion", "s03", core.manifest_entry("s03_lora4_qe_v1.mp4", "m", 1, {}, fingerprint="abc"))
    page = review_sheet.build(ep_dir).read_text()
    assert page.count("OLD (inputs not tracked)") == 1
    assert "s03_lora4_v1.mp4 · <b style" in page


def test_auto_path_uses_nolora_for_emotion_shots_and_lora4_for_the_rest():
    jobs = {j.shot: j for j in motion.plan(PILOT, ["s01", "s03"], paths=("auto",), kinds=("silent", "talk"), auto_pick=True)}
    assert jobs["s01"].params["path"] == "nolora" and jobs["s01"].outputs == ["s01_nolora_v1.mp4"]       # "cold fury" talk shot
    assert jobs["s03"].params["path"] == "lora4"                                                         # silent insert, no on-screen emotion
    both = motion.plan(PILOT, ["s01"], paths=("auto", "nolora"), kinds=("talk",), auto_pick=True)
    assert len(both) == 1                                                                                # auto and nolora are the same job here


def test_upscale_latest_follows_the_newest_tracked_clip(ep_dir):
    import os
    md = core.episode_paths(ep_dir).work("motion")
    md.mkdir(parents=True)
    for name, mtime, tracked in (("s03_lora4_qe_v1.mp4", 100, True), ("s03_nolora_qe_v1.mp4", 200, True), ("s03_old_v1.mp4", 300, False)):
        (md / name).write_bytes(b"x")
        os.utime(md / name, (mtime, mtime))
        core.add_manifest_entry(ep_dir, "motion", "s03", core.manifest_entry(name, "m", 1, {}, **({"fingerprint": "f"} if tracked else {})))
    job = upscale.plan(ep_dir, ["s03"], auto_pick="latest")[0]
    assert job.inputs["clip"].endswith("s03_nolora_qe_v1.mp4") and job.outputs == ["s03_nolora_qe_v1_up.mp4"]     # newest TRACKED clip
    assert upscale.plan(ep_dir, ["s05"], auto_pick="latest", strict=False)[0].note == "no tracked clip for this shot yet"


def test_n7_wait_loops_treat_an_empty_reply_as_still_running_not_finished():
    text = (REPO / "setup" / "gpu" / "n7.sh").read_text()
    assert 'echo "${r:-unknown}"' in text                                  # a dropped connection is "unknown"
    assert '= "yes" ]; do' not in text                                     # no loop may end just because the answer was not "yes"
    assert text.count('!= "no" ]') >= 5


def test_clip_length_follows_the_shot_and_stays_a_valid_wan_length():
    assert [motion.frames_for(d) for d in (1.2, 2.0, 3.0, 4.6, 5.0)] == [33, 41, 57, 81, 81]
    assert all((motion.frames_for(d / 10) - 1) % 4 == 0 for d in range(12, 51))     # Wan needs 4n+1 frames
    job = motion.plan(PILOT, ["s03"], auto_pick=True)[0]                              # s03 is a 3.2 s insert in the frozen pilot
    assert job.params["frames"] == job.params["substitute"]["@Size.length"] == motion.frames_for(3.2)
