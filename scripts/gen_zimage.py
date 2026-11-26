#!/usr/bin/env python3
"""Generate stills with Z-Image-Turbo (Apache-2.0 per its HF page) from shots.json on a local NVIDIA GPU.

Same layout as gen_visuals.py: resumable, outputs <out>/stills/sNN_vK.png (or sNN.png with --variants 1) and
<out>/timing_zimage.json. Needs diffusers from source (requirements-gpu.txt has it). Settings follow the model card:
8 DiT steps (num_inference_steps=9), guidance_scale=0.0.
  python gen_zimage.py --only s01,s05 --variants 2     # quick test
  python gen_zimage.py --variants 3                    # all shots, 3 seeds each
"""
import argparse
import gc
import json
import time
from pathlib import Path

import torch


def size(s):
    w, h = s.lower().split("x")
    return int(w), int(h)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default="shots.json")
    ap.add_argument("--out", default="gen_out")
    ap.add_argument("--only", default="", help="comma-separated shot ids, e.g. s01,s02")
    ap.add_argument("--force", action="store_true", help="regenerate existing files")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--variants", type=int, default=1, help="stills per shot (sNN_v1.png, ...)")
    ap.add_argument("--size", default="768x1344", help="WxH, multiples of 16")
    ap.add_argument("--steps", type=int, default=9, help="model card: 9 = 8 DiT forwards")
    ap.add_argument("--no-offload", action="store_true", help="keep everything on the GPU (faster, needs about 20+ GB)")
    a = ap.parse_args()

    spec = json.load(open(a.shots))
    shots = spec["shots"]
    if a.only:
        keep = set(a.only.split(","))
        shots = [s for s in shots if s["id"] in keep]
    d = Path(a.out) / "stills"
    d.mkdir(parents=True, exist_ok=True)
    jobs = []
    for s in shots:
        for k in range(a.variants):
            name = f"{s['id']}.png" if a.variants == 1 else f"{s['id']}_v{k + 1}.png"
            if a.force or not (d / name).exists():
                jobs.append((s, name, a.seed + k))
    if not jobs:
        print("stills: nothing to do")
        return

    from diffusers import ZImagePipeline

    pipe = ZImagePipeline.from_pretrained("Tongyi-MAI/Z-Image-Turbo", torch_dtype=torch.bfloat16, low_cpu_mem_usage=False)
    if a.no_offload:
        pipe.to("cuda")
    else:
        pipe.enable_model_cpu_offload()
    w, h = size(a.size)
    timing = {}
    tpath = Path(a.out) / "timing_zimage.json"
    if tpath.exists():
        timing = json.load(open(tpath))
    for s, name, seed in jobs:
        t0 = time.time()
        img = pipe(prompt=f"{s['image_prompt']}. Style: {spec['style']}", width=w, height=h,
                   num_inference_steps=a.steps, guidance_scale=0.0,
                   generator=torch.Generator("cuda").manual_seed(seed)).images[0]
        img.save(d / name)
        timing[name] = round(time.time() - t0, 1)
        print(f"still {name}: {timing[name]}s", flush=True)
        json.dump(timing, open(tpath, "w"), indent=1)
    del pipe
    gc.collect()
    torch.cuda.empty_cache()


if __name__ == "__main__":
    main()
