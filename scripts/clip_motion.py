"""Measure how much a clip moves, so "almost static" is a number and not an impression.

  .venv/bin/python scripts/clip_motion.py assets/clips_v3 assets/clips

Per clip: mean absolute difference between consecutive frames (0-255 grey scale, 90x160), and
between the first and last frame. Calibration point: on the 2026-11-13 clips, s02 (judged "almost
static") scored 0.63 and s05_hr (no visible motion) 0.19. Only a ranking aid; watch the clip to judge.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

W, H = 90, 160


def frames(path):
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"scale={W}:{H},format=gray",
           "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)


def motion(path):
    f = frames(path)
    step = np.abs(np.diff(f, axis=0)).mean()
    span = np.abs(f[-1] - f[0]).mean()
    return len(f), step, span


if __name__ == "__main__":
    for folder in sys.argv[1:]:
        print(f"\n{folder}\n{'clip':<12}{'frames':>7}{'step':>8}{'first-last':>12}")
        for p in sorted(Path(folder).glob("*.mp4")):
            n, step, span = motion(p)
            print(f"{p.stem:<12}{n:>7}{step:>8.2f}{span:>12.1f}")
