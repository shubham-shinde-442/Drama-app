"""Stage keyframes: one still per shot variant with Z-Image-Turbo in ComfyUI (a GPU box runs this).

  python -m studio.stages.keyframes --episode episodes/room-12/e01 --shots s01,s11 --variants 3 [--dry-run] [--force]
  python -m studio.stages.keyframes --episode ... --engine qwenedit [--auto-pick-refs]   # same character in every shot

Engine zimage (default): work/keyframes/sNN_vK.png from the shot's image_prompt alone (a new face per shot).
Engine qwenedit: work/keyframes/sNN_qe_vK.png made with Qwen-Image-Edit-2511 (4-step Lightning) from the picked casting portrait(s)
of the characters in the shot (1 or 2 reference images; picks of stage refs; --auto-pick-refs = TESTS ONLY, uses <id>_v1.png).
Shots without a visible character reference are left out of that engine. Output also: manifest.json. Resumable (existing files are skipped). The owner picks one
variant per shot into picks.json; the motion stage reads that pick. Settings are the official ComfyUI template's
(8 steps, cfg 1, res_multistep/simple, shift 3), flattened to studio/workflows/keyframes_zimage.json.
No character reference images are used yet (the refs stage is not built), so identity across shots is NOT tested.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

from studio import core
from studio.stages import _comfy

STAGE = "keyframes"
WORKFLOW = "keyframes_zimage"
MODEL = "Comfy-Org/z_image_turbo@6fc90a3b1b65"      # ComfyUI repack of Tongyi-MAI/Z-Image-Turbo (Apache-2.0 on the card)
SIZE = (832, 1472)                                   # multiples of 16, about 9:16 (our pick; not an official size)
BASE_SEED = 1000
DEFAULT_VARIANTS = 3
QE_MODEL = "Comfy-Org/Qwen-Image-Edit@f68ace85e60b (qwen_image_edit_2511_fp8mixed + Lightning 4-step LoRA)"
QE_WORKFLOWS = {1: "keyframes_qwenedit_1ref", 2: "keyframes_qwenedit_2ref"}
QE_BASE_SEED = 3000


def seed_for(shot_index: int, variant: int) -> int:
    return BASE_SEED + 100 * shot_index + variant


def edit_instruction(names: list[str], scene: str) -> str:
    """Instruction for Qwen-Image-Edit: keep the people from the reference images, draw the shot's scene."""
    who = " ".join(f"Image {i} shows {n}, the character reference." for i, n in enumerate(names, 1))
    keep = ("Keep the person in image 1 exactly: the same face, hair, skin, marks and clothing."
            if len(names) == 1 else "Keep both people exactly as in their reference images: the same faces, hair, skin, marks and clothing.")
    return f"{who} {keep} Create this new scene as a photograph: {scene}"


def _plan_qwenedit(episode_dir, shots, variants, force, auto_pick_refs, strict) -> list[core.GPUJob]:
    episode = core.load_episode(episode_dir)
    ep = core.episode_paths(episode_dir)
    bible = core.load_bible(ep.bible)
    chars = {c["id"]: c for c in bible["characters"]}
    order = {s["id"]: i for i, s in enumerate(episode["shots"])}
    jobs = []
    for s in core.select_shots(episode, shots):
        visible = [c for c in s["characters"] if chars[c].get("visibility") != "voice_only"]
        refs = []
        for cid in visible:
            f = (ep.work("refs") / f"{cid}_v1.png") if auto_pick_refs else core.get_pick(episode_dir, "refs", cid)
            if f is not None:
                refs.append((cid, f))
        if not refs:
            if visible and strict:
                raise core.StudioError(f"{s['id']}: no reference picked for {', '.join(visible)}: run the refs stage, then "
                                       "python -m studio.pick <episode> refs <character> <file> (or --auto-pick-refs for a test)")
            continue
        refs = refs[:2]
        for k in range(1, (variants or DEFAULT_VARIANTS) + 1):
            name, seed = f"{s['id']}_qe_v{k}.png", QE_BASE_SEED + 100 * order[s["id"]] + k
            instr = edit_instruction([chars[c]["name"] for c, _ in refs], s["image_prompt"])
            jobs.append(core.GPUJob(
                stage=STAGE, shot=s["id"], outputs=[name], host=core.current_host(), model=QE_MODEL, seed=seed,
                workflow=QE_WORKFLOWS[len(refs)], est_vram_gb=22.0, skip=core.output_done(episode_dir, STAGE, name, force=force),
                inputs={"refs": [str(f) for _, f in refs], "auto_picked": auto_pick_refs},
                params={"size": list(SIZE), "steps": 4, "cfg": 1.0, "engine": "qwenedit", "substitute": {
                    "@Prompt.prompt": instr, "@Size.width": SIZE[0], "@Size.height": SIZE[1], "@Seed.seed": seed,
                    "@Save.filename_prefix": f"studio/{ep.series_id}_{episode['episode']:02d}_{s['id']}_qe_v{k}"}}))
    return jobs


def plan(episode_dir, shots=None, *, variants=None, force=False, engine="zimage", auto_pick_refs=False, strict=True) -> list[core.GPUJob]:
    if engine == "qwenedit":
        return _plan_qwenedit(episode_dir, shots, variants, force, auto_pick_refs, strict)
    if engine != "zimage":
        raise core.StudioError(f"unknown engine '{engine}' (known: zimage, qwenedit)")
    episode = core.load_episode(episode_dir)
    paths = core.episode_paths(episode_dir)
    order = {s["id"]: i for i, s in enumerate(episode["shots"])}
    jobs = []
    for s in core.select_shots(episode, shots):
        for k in range(1, (variants or DEFAULT_VARIANTS) + 1):
            name, seed = f"{s['id']}_v{k}.png", seed_for(order[s["id"]], k)
            jobs.append(core.GPUJob(
                stage=STAGE, shot=s["id"], outputs=[name], host=core.current_host(), model=MODEL, seed=seed,
                workflow=WORKFLOW, est_vram_gb=16.0, skip=core.output_done(episode_dir, STAGE, name, force=force),
                inputs={"image_prompt": s["image_prompt"]},
                params={"size": list(SIZE), "steps": 8, "cfg": 1, "sampler": "res_multistep", "shift": 3,
                        "substitute": {"@Prompt.text": s["image_prompt"], "@Size.width": SIZE[0], "@Size.height": SIZE[1],
                                       "@Seed.seed": seed,
                                       "@Save.filename_prefix": f"studio/{paths.series_id}_{episode['episode']:02d}_{s['id']}_v{k}"}}))
    return jobs


def run(episode_dir, shots=None, *, dry_run=False, force=False, variants=None, engine=None, auto_pick_refs=None) -> dict:
    engine = engine or os.environ.get("STUDIO_KEYFRAME_ENGINE", "zimage")
    auto_pick_refs = os.environ.get("STUDIO_AUTO_PICK_REFS") == "1" if auto_pick_refs is None else auto_pick_refs
    jobs = plan(episode_dir, shots, variants=variants, force=force, engine=engine, auto_pick_refs=auto_pick_refs, strict=not dry_run)
    if dry_run:
        return {"jobs": [j.to_dict() for j in jobs]}
    if engine == "qwenedit":
        refs_of = lambda j: {f"@Image {i}.image": f for i, f in enumerate(j.inputs["refs"], 1)}      # noqa: E731
        return _comfy.execute(episode_dir, STAGE, jobs, model=QE_MODEL, uploads=refs_of, timeout=1800)
    todo = [j for j in jobs if not j.skip]
    done, failed = [], []
    if todo:
        client = core.ComfyClient(core.comfy_url())
        dest = core.episode_paths(episode_dir).work(STAGE)
        for j in todo:
            t0 = time.monotonic()
            try:
                wf = core.substitute(core.load_workflow(WORKFLOW), j.params["substitute"])
                pid = core.job_prompt_id(core.episode_paths(episode_dir).series_id, STAGE, j.shot, j.outputs[0], j.seed)
                client.run(wf, dest, prompt_id=pid, names=j.outputs, timeout=1800)
            except (core.StudioError, TimeoutError) as e:
                failed.append({"file": j.outputs[0], "error": str(e)})
                print(f"FAILED {j.outputs[0]}: {e}", file=sys.stderr, flush=True)
                continue
            took = time.monotonic() - t0
            core.add_manifest_entry(episode_dir, STAGE, j.shot, core.manifest_entry(
                j.outputs[0], MODEL, j.seed, {k: v for k, v in j.params.items() if k != "substitute"}, took_s=took, host=j.host))
            done.append(j.outputs[0])
            print(f"keyframe {j.outputs[0]} done in {took:.0f}s", flush=True)
    return {"done": done, "failed": failed, "skipped": [j.outputs[0] for j in jobs if j.skip]}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.stages.keyframes", description=__doc__.splitlines()[0])
    ap.add_argument("--episode", required=True)
    ap.add_argument("--shots")
    ap.add_argument("--variants", type=int, default=None)
    ap.add_argument("--engine", choices=["zimage", "qwenedit"], default="zimage")
    ap.add_argument("--auto-pick-refs", action="store_true", help="TEST ONLY (qwenedit): use casting portrait variant 1 without owner review")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    try:
        res = run(a.episode, core.parse_shots_arg(a.shots), dry_run=a.dry_run, force=a.force, variants=a.variants,
                  engine=a.engine, auto_pick_refs=a.auto_pick_refs)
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
