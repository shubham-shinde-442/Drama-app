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


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.voice_pack", description=__doc__.splitlines()[0])
    ap.add_argument("paths", nargs="+", help="episode folders, or with --check: the pack file then the WAV folder")
    ap.add_argument("--out", default="out/voice_test/voice_pack.json")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args(argv)
    try:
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
