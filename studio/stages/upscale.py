"""Stage upscale: SeedVR2 3B (fp8) video upscale of the picked clips to 1080x1920, in ComfyUI (a GPU box runs this).

  python -m studio.stages.upscale --episode episodes/room-12/e01 --shots s01,s11 --auto-pick lora4_qe [--dry-run] [--force]

Input: the owner's pick per shot (picks.json, stage motion). --auto-pick <name> is for TESTS ONLY: it takes work/motion/sNN_<name>_v1.mp4 (e.g. lora4 or lora4_qe), or `latest` = the newest clip
whose inputs are tracked (follows whatever sampler path `motion --paths auto` chose)
without review. Output: work/upscale/sNN_v1.mp4. Settings: the official ComfyUI template (1 step, cfg 1, euler/simple, colour match
lab). Because 480x832 is not exactly 9:16, the frame is scaled to 1080x1920 with a centre crop (about 2.5% of the width is cut).
Watch skin in the result: SeedVR2 can look waxy; the sharper alternative is the old 3B file, the smoother one the current file.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from studio import core
from studio.stages import _comfy

STAGE = "upscale"
WORKFLOW = "upscale_seedvr2"
MODEL = "Comfy-Org/SeedVR2@a31b4bb015e3 (seedvr2_3b_fp8_e4m3fn)"
SIZE = (1080, 1920)
BASE_SEED = 42


def plan(episode_dir, shots=None, *, auto_pick=None, force=False, strict=True) -> list[core.GPUJob]:
    episode = core.load_episode(episode_dir)
    ep = core.episode_paths(episode_dir)
    order = {s["id"]: i for i, s in enumerate(episode["shots"])}
    jobs = []
    for s in core.select_shots(episode, shots):
        if auto_pick == "latest":
            man = core.read_manifest(episode_dir, "motion")
            tracked = [f for f in sorted(ep.work("motion").glob(f"{s['id']}_*.mp4"))
                       if any(e.get("file") == f.name and e.get("fingerprint") for e in man.get(s["id"], []))]
            clip = max(tracked, key=lambda f: f.stat().st_mtime) if tracked else "<no tracked clip yet>"
        elif auto_pick:
            clip = ep.work("motion") / f"{s['id']}_{auto_pick}_v1.mp4"
        else:
            clip = core.get_pick(episode_dir, "motion", s["id"], required=strict) or "<no owner pick yet>"
        name = (Path(str(clip)).stem + "_up.mp4") if str(clip).endswith(".mp4") else f"{s['id']}_up.mp4"   # bound to its input clip
        seed = BASE_SEED + order[s["id"]]
        jobs.append(core.GPUJob(
            stage=STAGE, shot=s["id"], outputs=[name], host=core.current_host(), model=MODEL, seed=seed, workflow=WORKFLOW,
            est_vram_gb=20.0,
            inputs={"clip": str(clip), "auto_picked": bool(auto_pick)},
            note="" if str(clip).endswith(".mp4") else ("needs an owner pick of a clip" if not auto_pick else "no tracked clip for this shot yet"),
            params={"size": list(SIZE), "steps": 1, "color_correction": "lab", "substitute": {
                "@Size.resize_type.width": SIZE[0], "@Size.resize_type.height": SIZE[1], "@Seed.seed": seed,
                "@Save.filename_prefix": f"studio/{ep.series_id}_{episode['episode']:02d}_{s['id']}_up"}}))
        _comfy.mark_fresh(episode_dir, STAGE, jobs[-1], force=force)
    return jobs


def run(episode_dir, shots=None, *, dry_run=False, force=False, variants=None, auto_pick=None) -> dict:
    auto_pick = auto_pick or os.environ.get("STUDIO_UPSCALE_AUTO_PICK") or None
    jobs = plan(episode_dir, shots, auto_pick=auto_pick, force=force, strict=not dry_run)
    if dry_run:
        return {"jobs": [j.to_dict() for j in jobs]}
    return _comfy.execute(episode_dir, STAGE, jobs, model=MODEL, uploads=lambda j: {"@Video.file": j.inputs["clip"]}, timeout=3600)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.stages.upscale", description=__doc__.splitlines()[0])
    ap.add_argument("--episode", required=True)
    ap.add_argument("--shots")
    ap.add_argument("--auto-pick", metavar="PATH", help="TEST ONLY: use work/motion/sNN_<PATH>_v1.mp4 (e.g. lora4) without owner review")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    try:
        res = run(a.episode, core.parse_shots_arg(a.shots), dry_run=a.dry_run, force=a.force, auto_pick=a.auto_pick)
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
