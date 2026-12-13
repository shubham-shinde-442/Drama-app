"""talk stage (Wan 2.2 S2V): workflow wiring and job planning; no GPU, no network."""
import json

import pytest

from studio import core
from studio.stages import talk
from studio.tests.test_stage_video import PILOT


def test_workflow_placeholders_all_fill():
    job = talk.plan(PILOT, ["s01"], auto_pick=True)[0]
    vals = dict(job.params["substitute"])
    vals.update({"@Ref image.image": "studio/s01.png", "@Voice.audio": "studio/s01.wav"})
    wf = core.substitute(core.load_workflow(talk.WORKFLOW), vals)
    assert not [1 for n in wf.values() for v in n["inputs"].values() if isinstance(v, str) and "{{" in v]
    assert wf["8"]["inputs"]["length"] == talk.FRAMES == 77 and wf["13"]["inputs"]["steps"] == 20
    assert wf["18"]["inputs"]["batch_index"] == talk.DROP_FIRST == 2 and wf["16"]["inputs"]["images"] == ["18", 0]


def test_only_shots_with_dialogue_get_a_job_and_audio_is_a_fingerprint_input():
    jobs = talk.plan(PILOT, None, auto_pick=True)
    ep = core.load_episode(PILOT)
    assert {j.shot for j in jobs} == {s["id"] for s in ep["shots"] if s.get("dialogue")}
    assert all(j.outputs[0].endswith("_s2v_hr_v1.mp4") for j in jobs)
    from studio.stages import _comfy
    assert "audio" in _comfy.INPUT_KEYS


def test_prep_refuses_missing_takes(tmp_path):
    with pytest.raises(core.StudioError, match="missing voice take"):
        talk.prep_audio(PILOT, ["s01"], voices_dir=tmp_path)
