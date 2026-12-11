"""Episode preflight lint (gates G2/G3 in docs/SERIES_PIPELINE_PLAN.md). Stdlib only, no GPU.

  python -m studio.preflight episodes/room-12/e01 [--json]

Errors block GPU spend (exit 1); warnings are craft advice from docs/content/WRITING_GUIDE.md.
Thresholds are proposals from research (2.5 words/s speech, Wan 2.2 A14B clip = 81 frames at
16 fps) and are meant to be tuned; none is a measured value.
"""
from __future__ import annotations

import argparse
import json
import sys

from studio import core
from studio.schema import Report

WORDS_PER_SEC = 2.5          # speech pace used by the writing guide
TAIL_S = 0.3                 # silence after a line before the cut
MAX_LINE_WORDS = 12
GEN_FRAMES, GEN_FPS = 81, 16  # Wan 2.2 A14B I2V default clip
MAX_CLIP_S = GEN_FRAMES / GEN_FPS   # 5.0625
SHOT_S = (1.2, 5.0)          # market study 2026-12-11: median shot 1.7 s
SHOT_COUNT = (14, 60)
TOTAL_WORDS = (60, 200)
IMAGE_PROMPT_WORDS = 120
MOTION_PROMPT_WORDS = 100
TARGET_WARN_S, TARGET_ERR_S = 3.0, 5.0
HOOK_LINE_START_S = 0.5


def _words(text: str) -> int:
    return len(text.split())


def preflight(episode: dict, root=None, bible: dict | None = None) -> Report:
    """Lint a validated episode dict. `root` (repo root) enables the refs-exist check."""
    rep = Report()
    shots = episode["shots"]
    total = sum(s["duration"] for s in shots)
    target = episode["target_seconds"]
    diff = abs(total - target)
    if diff > TARGET_ERR_S:
        rep.err("episode.shots", f"total {total:.1f}s is {diff:.1f}s from target_seconds {target}")
    elif diff > TARGET_WARN_S:
        rep.warn("episode.shots", f"total {total:.1f}s is {diff:.1f}s from target_seconds {target}")
    if not SHOT_COUNT[0] <= len(shots) <= SHOT_COUNT[1]:
        rep.warn("episode.shots", f"{len(shots)} shots (guide: {SHOT_COUNT[0]}-{SHOT_COUNT[1]})")

    words_total, locations = 0, set()
    for i, s in enumerate(shots):
        p, dur = f"shots[{i}] ({s['id']})", s["duration"]
        locations.add(s["location"])
        if dur > MAX_CLIP_S:
            rep.err(f"{p}.duration", f"{dur}s is longer than one Wan clip ({MAX_CLIP_S:.2f}s = {GEN_FRAMES} frames at {GEN_FPS} fps)")
        elif not SHOT_S[0] <= dur <= SHOT_S[1]:
            rep.warn(f"{p}.duration", f"{dur}s (guide: {SHOT_S[0]}-{SHOT_S[1]}s)")
        if _words(s["image_prompt"]) > IMAGE_PROMPT_WORDS:
            rep.warn(f"{p}.image_prompt", f"{_words(s['image_prompt'])} words (budget {IMAGE_PROMPT_WORDS}); compose from bible tokens instead of repeating them")
        if _words(s["motion_prompt"]) > MOTION_PROMPT_WORDS:
            rep.warn(f"{p}.motion_prompt", f"{_words(s['motion_prompt'])} words (budget {MOTION_PROMPT_WORDS}; motion and camera only)")
        if len(s["characters"]) > 2:
            rep.warn(f"{p}.characters", f"{len(s['characters'])} characters (guide: at most 2 per shot)")

        onscreen = set()
        for j, ln in enumerate(s.get("dialogue", [])):
            lp, n = f"{p}.dialogue[{j}]", _words(ln["line"])
            words_total += n
            if n > MAX_LINE_WORDS:
                rep.err(f"{lp}.line", f"{n} words (max {MAX_LINE_WORDS})")
            need = ln["start"] + n / WORDS_PER_SEC + TAIL_S
            if need > dur + 1e-6:
                fit = max(int((dur - ln["start"] - TAIL_S) * WORDS_PER_SEC), 0)
                rep.err(f"{lp}", f"needs {need:.1f}s but shot is {dur}s (at {WORDS_PER_SEC} words/s this line fits about {fit} words)")
            default = "onscreen" if s["kind"] == "talk" else "offscreen"
            if ln.get("delivery", default) == "onscreen":
                onscreen.add(ln["speaker"])
        if s["kind"] == "talk":
            if not onscreen:
                rep.err(f"{p}.dialogue", "talk shot has no onscreen line")
            elif len(onscreen) > 1:
                rep.err(f"{p}.dialogue", f"talk shot has {len(onscreen)} onscreen speakers (one per talk shot)")

    lo, hi = TOTAL_WORDS
    if not lo <= words_total <= hi:
        rep.warn("episode.dialogue", f"{words_total} spoken words (guide: {lo}-{hi})")
    if len(locations) > 2:
        rep.warn("episode.shots", f"{len(locations)} locations ({', '.join(sorted(locations))}); guide: 1-2 per episode, flashbacks excepted")
    if shots[0]["beat"] != "hook":
        rep.warn("shots[0].beat", f"first shot beat is '{shots[0]['beat']}', expected 'hook'")
    first_lines = shots[0].get("dialogue", [])
    if first_lines and first_lines[0]["start"] > HOOK_LINE_START_S:
        rep.warn("shots[0].dialogue[0].start", f"hook line starts at {first_lines[0]['start']}s (guide: by 0.3s)")
    if shots[-1]["beat"] != "cliffhanger":
        rep.warn(f"shots[{len(shots) - 1}].beat", f"last shot beat is '{shots[-1]['beat']}', expected 'cliffhanger'")

    if bible is not None:
        used = {c for s in shots for c in s["characters"]}
        for c in bible["characters"]:
            if c["id"] in used and not c["refs"]:
                rep.warn(f"bible.characters[{c['id']}].refs", "no approved reference images yet (gate G4)")
            elif root is not None:
                for r in c["refs"]:
                    if not (root / r).is_file():
                        rep.err(f"bible.characters[{c['id']}].refs", f"missing file {r}")
    return rep


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.preflight", description=__doc__.splitlines()[0])
    ap.add_argument("episode", help="episodes/<series>/<ep> folder")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    try:
        episode = core.load_episode(a.episode)
        paths = core.episode_paths(a.episode)
        bible = core.load_bible(paths.bible) if paths.bible.exists() else None
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    rep = preflight(episode, paths.root, bible)
    if a.json:
        print(json.dumps({"ok": rep.ok, "errors": rep.errors, "warnings": rep.warnings}, indent=2))
    else:
        for w in rep.warnings:
            print(f"warning: {w}")
        for e in rep.errors:
            print(f"error: {e}")
        print(f"preflight {'OK' if rep.ok else 'FAILED'}: {len(rep.errors)} error(s), {len(rep.warnings)} warning(s)")
    return 0 if rep.ok else 1


if __name__ == "__main__":
    sys.exit(main())
