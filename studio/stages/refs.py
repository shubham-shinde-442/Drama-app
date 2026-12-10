"""Stage refs: casting portraits for each visible character, with Z-Image-Turbo in ComfyUI (a GPU box runs this).

  python -m studio.stages.refs --episode episodes/room-12/e01 --variants 4 [--characters mara,ellis] [--dry-run] [--force]

Output: work/refs/<character>_vK.png. The owner picks ONE portrait per character (it becomes that character's face for the
whole series): python -m studio.pick <episode> refs mara mara_v2.png. The keyframes stage (engine qwenedit) then makes
every shot from that picked portrait. Voice-only characters (Warden) are skipped. Faces are generated fictional faces:
check each picked portrait for a lookalike of a real person (reverse-image search) before using it.
"""
from __future__ import annotations

import argparse
import json
import sys

from studio import core
from studio.stages import _comfy
from studio.stages.keyframes import MODEL, SIZE, WORKFLOW

STAGE = "refs"
BASE_SEED = 500
DEFAULT_VARIANTS = 4


def face_hidden(char: dict) -> bool:
    """A character whose face the story hides (the bible look says the face is in shadow) must NOT get a face portrait."""
    return "shadow" in char["look"].lower()


def prompt_for(char: dict) -> str:
    wardrobe = "; ".join(char.get("wardrobe") or [])
    if face_hidden(char):
        return (f"Vertical full-figure casting photograph, standing, seen from the front. {char['look']} Wearing: {wardrobe}. The hood is up and the "
                "face is completely hidden in black shadow, no eyes, nose or mouth visible. Dim backlight, plain dark background, 35mm photo, fine grain.")
    return (f"Vertical medium close-up casting photograph. {char['look']} Wearing: {wardrobe}. Neutral expression, looking at the camera, "
            "soft even light, plain dark background, natural unretouched skin with visible pores, 35mm photo, fine grain.")


def plan(episode_dir, characters=None, *, variants=None, force=False) -> list[core.GPUJob]:
    ep = core.episode_paths(episode_dir)
    bible = core.load_bible(ep.bible)
    jobs = []
    for i, c in enumerate(bible["characters"]):
        if c.get("visibility") == "voice_only" or (characters and c["id"] not in characters):
            continue
        for k in range(1, (variants or DEFAULT_VARIANTS) + 1):
            name, seed = f"{c['id']}_v{k}.png", BASE_SEED + 100 * i + k
            jobs.append(core.GPUJob(
                stage=STAGE, shot=c["id"], outputs=[name], host=core.current_host(), model=MODEL, seed=seed, workflow=WORKFLOW,
                est_vram_gb=16.0, inputs={"image_prompt": prompt_for(c)},
                params={"size": list(SIZE), "substitute": {
                    "@Prompt.text": prompt_for(c), "@Size.width": SIZE[0], "@Size.height": SIZE[1], "@Seed.seed": seed,
                    "@Save.filename_prefix": f"studio/{ep.series_id}_ref_{c['id']}_v{k}"}}))
            _comfy.mark_fresh(episode_dir, STAGE, jobs[-1], force=force)
    return jobs


def run(episode_dir, characters=None, *, dry_run=False, force=False, variants=None) -> dict:
    jobs = plan(episode_dir, characters, variants=variants, force=force)
    if dry_run:
        return {"jobs": [j.to_dict() for j in jobs]}
    return _comfy.execute(episode_dir, STAGE, jobs, model=MODEL, timeout=1800)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.stages.refs", description=__doc__.splitlines()[0])
    ap.add_argument("--episode", required=True)
    ap.add_argument("--characters", help="comma list of character ids (default: every visible character)")
    ap.add_argument("--variants", type=int, default=None)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    try:
        res = run(a.episode, a.characters.split(",") if a.characters else None, dry_run=a.dry_run, force=a.force, variants=a.variants)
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
