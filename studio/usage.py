"""GPU time recorded by the studio stages and the voice test. Stdlib only; runs on the Mac or on the GPU box.

  python -m studio.usage [repo root] [--voice <voice_out folder>]

Sums `took_s` from every episodes/*/*/work/<stage>/manifest.json (seconds the stage spent per output, wall clock while the
GPU was held) and from the voice test's timing.json. Model loading time and downloads are NOT included.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path


def collect(root: Path, voice_dir: Path | None = None) -> dict:
    stages: dict = {}
    for man in sorted(Path(root).glob("episodes/*/*/work/*/manifest.json")):
        stage = man.parent.name
        row = stages.setdefault(stage, {"outputs": 0, "seconds": 0.0})
        for entries in json.loads(man.read_text()).values():
            for e in entries:
                row["outputs"] += 1
                row["seconds"] += float(e.get("took_s") or 0)
    if voice_dir and (Path(voice_dir) / "timing.json").is_file():
        t = json.loads((Path(voice_dir) / "timing.json").read_text())
        rows = t.get("timing", [])
        stages["voices (test)"] = {"outputs": len(rows), "seconds": sum(r.get("gen_s", 0) for r in rows),
                                   "peak_vram_gib": t.get("peak_vram_gib")}
    return stages


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.usage", description=__doc__.splitlines()[0])
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--voice", help="folder with the voice test's timing.json")
    a = ap.parse_args(argv)
    stages = collect(Path(a.root), Path(a.voice) if a.voice else None)
    if not stages:
        print("no manifests found")
        return 0
    total = 0.0
    for name, r in stages.items():
        total += r["seconds"]
        extra = f", peak VRAM {r['peak_vram_gib']} GiB" if r.get("peak_vram_gib") else ""
        print(f"{name:<16} {r['outputs']:>3} outputs  {r['seconds']:>8.0f} s  ({r['seconds'] / 60:5.1f} min){extra}")
    print(f"{'TOTAL':<16} {'':>3}          {total:>8.0f} s  ({total / 60:5.1f} min)  generation time only, without model loading")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
