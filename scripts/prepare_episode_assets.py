#!/usr/bin/env python3
"""Copy each shot's still into <episode>/assets/stills/<shot id>.png from its stills_source.

  new:X          -> <episode>/new/X.png        (the chosen file for a newly generated still; you create it from gen_new/<model>/X_vN.png)
  reuse:NAME     -> <episode>/assets/stills/NAME.png (same episode)  or  <episode>/new/NAME.png
  reuse:eNN/NAME -> episodes/eNN/new/NAME.png  or  episodes/eNN/assets/stills/NAME.png
Prints what is still missing (those shots build as placeholder cards).
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def resolve(ep: Path, src: str):
    if src.startswith("new:"):
        return ep / "new" / f"{src[4:]}.png"
    if src.startswith("reuse:"):
        name = src[6:]
        if "/" in name:
            other, name = name.split("/", 1)
            e2 = ROOT / "episodes" / other
            for c in (e2 / "new" / f"{name}.png", e2 / "assets" / "stills" / f"{name}.png"):
                if c.exists():
                    return c
            return e2 / "new" / f"{name}.png"
        for c in (ep / "new" / f"{name}.png", ep / "assets" / "stills" / f"{name}.png"):
            if c.exists():
                return c
        return ep / "new" / f"{name}.png"
    return None


def main():
    ep = ROOT / "episodes" / sys.argv[1]
    spec = json.loads((ep / "shots.json").read_text())
    dest_dir = ep / "assets" / "stills"
    dest_dir.mkdir(parents=True, exist_ok=True)
    missing, copied = [], 0
    for s in spec["shots"]:
        dest = dest_dir / f"{s['id']}.png"
        src = s.get("stills_source", "")
        f = resolve(ep, src)
        if f is None:          # picked stills (already in place)
            continue
        if f.exists():
            if f.resolve() != dest.resolve():
                shutil.copy(f, dest)
                copied += 1
        elif not dest.exists():
            missing.append(f"{s['id']} <- {src}")
    print(f"{sys.argv[1]}: copied {copied}; missing {len(missing)}")
    for m in missing:
        print("  missing:", m)


if __name__ == "__main__":
    main()
