"""Voice pack: everything a TTS test or the voices stage needs, from the bible and the scripted episodes.

  .venv/bin/python -m studio.voice_pack episodes/room-12/e01 episodes/room-12/e02 [--out out/voice_test/voice_pack.json]
  .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json <folder of <line id>.wav files>

The pack lists each character's designed-voice description (bible `voice.voice_id_or_prompt`) and every
dialogue line with its text, emotion note, delivery and a time budget (`max_spoken_s`: how long the spoken
line may last inside its shot). `--check` measures the WAVs a TTS run produced against those budgets, because
the real spoken length, not a words-per-second estimate, decides whether a line fits.
Never use a real person's voice as a reference: designed voices only (CLAUDE.md).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

from studio import core, preflight


def build_pack(episode_dirs: list) -> dict:
    series, characters, lines = None, {}, []
    for d in episode_dirs:
        paths = core.episode_paths(d)
        if series not in (None, paths.series_id):
            raise core.StudioError(f"{d}: all episodes must belong to one series ('{series}' vs '{paths.series_id}')")
        series = paths.series_id
        bible = core.load_bible(paths.bible)
        episode = core.load_episode(d)
        for c in bible["characters"]:
            v = c["voice"]
            characters[c["id"]] = {"name": c["name"], "design": v["voice_id_or_prompt"], "notes": v["notes"], "engine": v["engine"]}
        for s in episode["shots"]:
            for j, ln in enumerate(s.get("dialogue", [])):
                default = "onscreen" if s["kind"] == "talk" else "offscreen"
                lines.append({
                    "id": f"e{episode['episode']:02d}_{s['id']}_{j}", "episode": episode["episode"], "shot": s["id"],
                    "speaker": ln["speaker"], "text": ln["line"], "emotion": ln.get("emotion", ""),
                    "delivery": ln.get("delivery", default), "words": len(ln["line"].split()), "start": ln["start"],
                    "shot_duration": s["duration"],
                    "max_spoken_s": round(s["duration"] - ln["start"] - preflight.TAIL_S, 2),
                    "post": "phone" if ln.get("delivery") == "phone" else None})
    return {"series": series, "generated": date.today().isoformat(), "characters": characters, "lines": lines,
            "rules": ["Designed voices only; never a real person's voice or recording as a reference.",
                      "Judge each take by ear: the owner ranks emotion and naturalness; Claude cannot hear audio.",
                      "A line that runs past max_spoken_s needs a faster delivery, a shorter line or a longer shot."]}


def wav_seconds(path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True)
    if r.returncode or not r.stdout.strip():
        raise core.StudioError(f"{path}: ffprobe could not read the audio ({r.stderr.strip()[:200]})")
    return float(r.stdout)


def check_takes(pack: dict, folder) -> dict:
    """Compare produced WAVs (`<line id>.wav`) with the budgets. Returns {missing, overruns, ok}."""
    folder, missing, overruns, ok = Path(folder), [], [], []
    for ln in pack["lines"]:
        f = folder / f"{ln['id']}.wav"
        if not f.is_file():
            missing.append(ln["id"])
            continue
        sec = wav_seconds(f)
        (overruns if sec > ln["max_spoken_s"] + 1e-6 else ok).append(
            {"id": ln["id"], "spoken_s": round(sec, 2), "max_spoken_s": ln["max_spoken_s"], "text": ln["text"]})
    return {"missing": missing, "overruns": overruns, "ok": [o["id"] for o in ok]}


def fit_durations(pack: dict, folder, *, step: float = 0.1) -> dict:
    """Shot durations that fit the real spoken lines (`<line id>.wav` in `folder`). Never shortens a shot.

    Returns {"changes": [{episode, shot, old, new}], "too_long": [{id, needs_s, text}], "missing": [ids]}.
    A line that would need more than one Wan clip (preflight.MAX_CLIP_S) is reported in `too_long`: shorten the line.
    """
    import math
    folder, need, missing, too_long = Path(folder), {}, [], []
    for ln in pack["lines"]:
        f = folder / f"{ln['id']}.wav"
        if not f.is_file():
            missing.append(ln["id"])
            continue
        required = ln["start"] + wav_seconds(f) + preflight.TAIL_S
        key = (ln["episode"], ln["shot"])
        need[key] = max(need.get(key, 0.0), required)
        if required > preflight.MAX_CLIP_S + 1e-9:
            too_long.append({"id": ln["id"], "needs_s": round(required, 2), "text": ln["text"]})
    shots = {(ln["episode"], ln["shot"]): ln["shot_duration"] for ln in pack["lines"]}
    changes = []
    for key, req in sorted(need.items()):
        new = min(math.ceil(req / step - 1e-9) * step, preflight.MAX_CLIP_S)
        new = round(new, 2)
        if new > shots[key] + 1e-9 and req <= preflight.MAX_CLIP_S + 1e-9:
            changes.append({"episode": key[0], "shot": key[1], "old": shots[key], "new": new})
    return {"changes": changes, "too_long": too_long, "missing": missing}


def apply_changes(series: str, changes: list, root=None) -> list:
    """Write the new durations into episodes/<series>/eNN/episode.json (formatting kept: 2-space JSON)."""
    root = Path(root) if root else Path(__file__).resolve().parent.parent
    done = []
    for ep in sorted({c["episode"] for c in changes}):
        path = root / "episodes" / series / f"e{ep:02d}" / "episode.json"
        data = core.read_json(path)
        by = {s["id"]: s for s in data["shots"]}
        for c in changes:
            if c["episode"] == ep:
                by[c["shot"]]["duration"] = c["new"]
                done.append(f"e{ep:02d} {c['shot']}: {c['old']} -> {c['new']}")
        core.atomic_write_json(path, data)
    return done


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.voice_pack", description=__doc__.splitlines()[0])
    ap.add_argument("paths", nargs="+", help="episode folders, or with --check: the pack file then the WAV folder")
    ap.add_argument("--out", default="out/voice_test/voice_pack.json")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--fit", action="store_true", help="propose shot durations that fit the real spoken lines: <pack> <wav folder>")
    ap.add_argument("--apply", action="store_true", help="with --fit: write the new durations into the episode files")
    a = ap.parse_args(argv)
    try:
        if a.fit:
            if len(a.paths) != 2:
                print("error: --fit needs <voice_pack.json> <wav folder>", file=sys.stderr)
                return 2
            pack = json.loads(Path(a.paths[0]).read_text())
            res = fit_durations(pack, a.paths[1])
            for c in res["changes"]:
                print(f"e{c['episode']:02d} {c['shot']}: {c['old']} -> {c['new']} s")
            for t in res["too_long"]:
                print(f"TOO LONG {t['id']}: needs {t['needs_s']}s, more than one Wan clip: shorten \"{t['text']}\"")
            for m in res["missing"]:
                print(f"missing {m}.wav")
            if a.apply and res["changes"]:
                for line in apply_changes(pack["series"], res["changes"]):
                    print("applied", line)
            print(f"{len(res['changes'])} shot(s) to lengthen, {len(res['too_long'])} line(s) too long, {len(res['missing'])} missing"
                  + ("" if a.apply else " (dry run; add --apply to write)"))
            return 1 if res["too_long"] else 0
        if a.check:
            if len(a.paths) != 2:
                print("error: --check needs <voice_pack.json> <wav folder>", file=sys.stderr)
                return 2
            res = check_takes(json.loads(Path(a.paths[0]).read_text()), a.paths[1])
            for m in res["missing"]:
                print(f"missing {m}.wav")
            for o in res["overruns"]:
                print(f"OVERRUN {o['id']}: {o['spoken_s']}s > {o['max_spoken_s']}s: \"{o['text']}\"")
            print(f"{len(res['ok'])} fit, {len(res['overruns'])} overrun, {len(res['missing'])} missing")
            return 1 if res["overruns"] else 0
        pack = build_pack(a.paths)
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(pack, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out}: {len(pack['characters'])} characters, {len(pack['lines'])} lines from {len(a.paths)} episode(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
