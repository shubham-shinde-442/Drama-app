"""Record the owner's pick of one output: python -m studio.pick <episode> <stage> <shot or character> <file>  |  --list

  python -m studio.pick episodes/room-12/e01 refs mara mara_v2.png          # the face for Mara
  python -m studio.pick episodes/room-12/e01 keyframes s01 s01_qe_v3.png
  python -m studio.pick episodes/room-12/e01 --list
Writes picks.json (core.set_pick). The file must exist in work/<stage>/.
"""
from __future__ import annotations

import argparse
import json
import sys

from studio import core


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.pick", description=__doc__.splitlines()[0])
    ap.add_argument("episode")
    ap.add_argument("stage", nargs="?")
    ap.add_argument("key", nargs="?", help="shot id (or character id for stage refs)")
    ap.add_argument("file", nargs="?")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args(argv)
    try:
        if a.list or not (a.stage and a.key and a.file):
            print(json.dumps(core.read_picks(a.episode), indent=2))
            return 0
        print(json.dumps(core.set_pick(a.episode, a.stage, a.key, a.file), indent=2))
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
