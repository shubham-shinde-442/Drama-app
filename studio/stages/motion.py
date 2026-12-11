"""Stage motion: Wan 2.2 image-to-video (A14B, fp8) in ComfyUI from the picked keyframe of each shot.

  python -m studio.stages.motion --episode episodes/room-12/e01 --shots s01,s11 --paths lora4,nolora --auto-pick [--dry-run]

Output: work/motion/sNN_<path>_vK.mp4 plus manifest.json; 480x832, 81 frames at 16 fps (5.06 s).
Two sampler paths from the official ComfyUI template, same seed so they can be compared (--paths auto picks per shot:
nolora for shots with an on-screen emotion note, lora4 for the rest; only nolora held the scripted expression in the s01 test):
  lora4   4 steps with the lightx2v 4-step LoRAs, cfg 1 (fast; known to slow motion; negative prompt has no effect)
  nolora  20 steps, cfg 3.5, no LoRA (about 9 min per clip on a 24 GB card according to the template notes)
Normally the owner's pick (picks.json) chooses the keyframe. --auto-pick uses variant 1 and is for TESTS ONLY (unreviewed).
By default only `silent` shots are animated (talk shots belong to the talk stage); --kinds silent,talk overrides that for a test.
Settings: shift 5, euler/simple, split at half the steps (template values); prompts per docs/HQ_VIDEO_PLAN.md.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

from studio import core
from studio.stages import _comfy

STAGE = "motion"
MODEL = "Comfy-Org/Wan_2.2_ComfyUI_Repackaged@5df3a4a3ed06"     # fp8_scaled experts, repack head 2026-11-18 (Apache-2.0 on the card)
SIZE = (480, 832)
FRAMES = 81                                                     # 4n+1; 5.06 s at 16 fps (the longest clip)
MIN_FRAMES, PAD_S = 33, 0.5                                     # shortest clip 2.06 s; spare seconds kept past the cut for trimming


def frames_for(duration: float) -> int:
    """Wan needs 4n+1 frames. Generate only what the shot needs (plus PAD_S): time is roughly linear in frames,
    and the upscale then works on the shorter clip too. The assembler trims or holds the last frame to the shot length."""
    need = -(-int((duration + PAD_S) * 16 * 1000) // 1000)              # ceil to whole frames without float noise
    n = -(-(need - 1) // 4) * 4 + 1
    return max(MIN_FRAMES, min(FRAMES, n))
AUTO = "auto"       # nolora for shots with an on-screen emotion note (they must hold the expression), lora4 for the rest
PATHS = {"lora4": {"workflow": "motion_wan22_lora4", "steps": 4, "cfg": 1.0},
         "nolora": {"workflow": "motion_wan22_nolora", "steps": 20, "cfg": 3.5}}
BASE_SEED = 7000


def resolve_path(path: str, shot: dict) -> str:
    """'auto' picks the sampler path per shot (decision 2026-12-10: only the 20-step path held the scripted expression)."""
    from studio.stages.keyframes import shot_emotion
    return ("nolora" if shot_emotion(shot) else "lora4") if path == AUTO else path


def hold_expression(shot: dict) -> str:
    """Clause appended to the motion prompt so the clip keeps the scripted emotion (the 4-step path ignores negative prompts,
    so 'never smiles' has to be said in the positive prompt). '' when the shot has no on-screen emotion note."""
    from studio.stages.keyframes import shot_emotion
    emo = shot_emotion(shot)
    return (f" The speaking character's expression stays {emo} throughout, shown subtly: a restrained, naturalistic performance with a"
            f" nearly still face, small eye and brow movements, no exaggerated acting, and it never turns into a smile or a laugh.") if emo else ""


def negative_prompt() -> str:
    return (core.WORKFLOWS_DIR / "wan_negative.txt").read_text(encoding="utf-8").strip()


def plan(episode_dir, shots=None, *, paths=("lora4",), kinds=("silent",), variants=1, auto_pick=False, force=False,
         strict=True, keyframes="zimage") -> list[core.GPUJob]:
    """Jobs for the motion stage. strict=False (dry runs) lists a shot without an owner pick instead of raising."""
    bad = [p for p in paths if p not in PATHS and p != AUTO]
    if bad:
        raise core.StudioError(f"unknown path(s) {bad} (known: {', '.join(PATHS)})")
    episode = core.load_episode(episode_dir)
    ep = core.episode_paths(episode_dir)
    order = {s["id"]: i for i, s in enumerate(episode["shots"])}
    jobs = []
    for s in core.select_shots(episode, shots):
        if s["kind"] not in kinds:
            continue
        if auto_pick:
            key_file = ep.work("keyframes") / (f"{s['id']}_qe_v1.png" if keyframes == "qe" else f"{s['id']}_v1.png")
        else:
            key_file = core.get_pick(episode_dir, "keyframes", s["id"], required=strict) or "<no owner pick yet>"
        for p in dict.fromkeys(resolve_path(x, s) for x in paths):
            for k in range(1, variants + 1):
                tag = "_qe" if keyframes == "qe" else ""                  # the name says which keyframe family the clip came from
                name, seed = f"{s['id']}_{p}{tag}_v{k}.mp4", BASE_SEED + 100 * order[s["id"]] + k   # same seed for every path: A/B
                jobs.append(core.GPUJob(
                    stage=STAGE, shot=s["id"], outputs=[name], host=core.current_host(), model=MODEL, seed=seed,
                    workflow=PATHS[p]["workflow"], est_vram_gb=22.0,
                    inputs={"keyframe": str(key_file), "motion_prompt": s["motion_prompt"] + hold_expression(s), "auto_picked": auto_pick},
                    note="" if str(key_file).endswith(".png") else "needs an owner pick of a keyframe",
                    params={"path": p, "size": list(SIZE), "frames": frames_for(s["duration"]), "fps": 16, "steps": PATHS[p]["steps"],
                            "cfg": PATHS[p]["cfg"], "shift": 5.0,
                            "substitute": {"@Prompt.text": s["motion_prompt"] + hold_expression(s), "@Negative.text": negative_prompt() + (
                                               ", smiling, laughing, grinning, teeth, exaggerated expression, theatrical acting, grimace, wide eyes, crying, shouting" if hold_expression(s) else ""),
                                           "@Size.width": SIZE[0], "@Size.height": SIZE[1], "@Size.length": frames_for(s["duration"]),
                                           "@Seed.noise_seed": seed,
                                           "@Save.filename_prefix": f"studio/{ep.series_id}_{episode['episode']:02d}_{s['id']}_{p}{tag}_v{k}"}}))
                _comfy.mark_fresh(episode_dir, STAGE, jobs[-1], force=force)
    return jobs


def run(episode_dir, shots=None, *, dry_run=False, force=False, variants=None, paths=None, kinds=None, auto_pick=None,
        keyframes=None) -> dict:
    paths = tuple(paths or os.environ.get("STUDIO_MOTION_PATHS", "lora4").split(","))
    kinds = tuple(kinds or os.environ.get("STUDIO_MOTION_KINDS", "silent").split(","))
    auto_pick = os.environ.get("STUDIO_AUTO_PICK") == "1" if auto_pick is None else auto_pick
    keyframes = keyframes or os.environ.get("STUDIO_MOTION_KEYFRAMES", "zimage")
    jobs = plan(episode_dir, shots, paths=paths, kinds=kinds, variants=variants or 1, auto_pick=auto_pick, force=force,
                strict=not dry_run, keyframes=keyframes)
    if dry_run:
        return {"jobs": [j.to_dict() for j in jobs]}
    return _comfy.execute(episode_dir, STAGE, jobs, model=MODEL, uploads=lambda j: {"@Start image.image": j.inputs["keyframe"]}, timeout=3600)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.stages.motion", description=__doc__.splitlines()[0])
    ap.add_argument("--episode", required=True)
    ap.add_argument("--shots")
    ap.add_argument("--variants", type=int, default=1, help="seeds per shot and path")
    ap.add_argument("--paths", default="lora4", help="comma list of: " + ", ".join(PATHS) + ", auto (nolora where the shot has an emotion note, else lora4)")
    ap.add_argument("--kinds", default="silent", help="shot kinds to animate: silent, talk or silent,talk (talk = test only)")
    ap.add_argument("--auto-pick", action="store_true", help="TEST ONLY: use keyframe variant 1 without owner review")
    ap.add_argument("--keyframes", choices=["zimage", "qe"], default="zimage", help="which keyframe family --auto-pick takes: sNN_v1.png or sNN_qe_v1.png")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    try:
        res = run(a.episode, core.parse_shots_arg(a.shots), dry_run=a.dry_run, force=a.force, variants=a.variants,
                  paths=a.paths.split(","), kinds=a.kinds.split(","), auto_pick=a.auto_pick, keyframes=a.keyframes)
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if a.dry_run:
        for j in res["jobs"]:
            print(core.GPUJob(**j).describe())
    else:
        print(json.dumps(res, indent=2))
    return 1 if res.get("failed") else 0


if __name__ == "__main__":
    sys.exit(main())
