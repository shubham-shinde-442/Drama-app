#!/usr/bin/env python3
"""Generate the NEW stills of an episode on a local NVIDIA GPU, with a chosen open model, several variants each.

  python gen_new_stills.py --shots shots.json --model klein --variants 3
  python gen_new_stills.py --shots shots.json --model zimage --variants 3 --only n01,n10

Models (licences read on 2026-11-14; re-check the model card before any commercial use):
  klein  = black-forest-labs/FLUX.2-klein-4B   Apache-2.0, ~13 GB VRAM, 4 steps, multi-reference editing (the 9B variant is NON-commercial: never use it)
  zimage = Tongyi-MAI/Z-Image-Turbo            Apache-2.0, 6B, ~16 GB class, 9 steps (= 8 forwards), text-to-image only
Needs diffusers installed from git (Flux2KleinPipeline, ZImagePipeline). Output: <out>/<model>/<id>_v1.png ...
Reference images (klein only): put gen_refs/mara.png, gen_refs/ellis.png next to this script; shots with "refs":["mara"] use them.
"""
import argparse
import gc
import json
import time
from pathlib import Path

import torch


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots", default="shots.json")
    ap.add_argument("--model", choices=["klein", "zimage"], required=True)
    ap.add_argument("--variants", type=int, default=3)
    ap.add_argument("--only", default="", help="comma-separated new-still ids, e.g. n01,n10")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--out", default="gen_new")
    ap.add_argument("--refs-dir", default="gen_refs")
    a = ap.parse_args()
    assert torch.cuda.is_available(), "no CUDA GPU visible to PyTorch"
    spec = json.loads(Path(a.shots).read_text())
    only = {x for x in a.only.split(",") if x}
    jobs = {}
    for s in spec["shots"]:
        src = s.get("stills_source", "")
        if src.startswith("new:"):
            nid = src[4:]
            if (not only or nid in only) and nid not in jobs:
                jobs[nid] = s
    out = Path(a.out) / a.model
    out.mkdir(parents=True, exist_ok=True)
    print(f"{a.model}: {len(jobs)} new stills x {a.variants} variants -> {out}", flush=True)
    timing = {}
    if a.model == "klein":
        from diffusers import Flux2KleinPipeline
        pipe = Flux2KleinPipeline.from_pretrained("black-forest-labs/FLUX.2-klein-4B", torch_dtype=torch.bfloat16)
        pipe.enable_model_cpu_offload()
        size = dict(height=1344, width=768)
        extra = dict(guidance_scale=1.0, num_inference_steps=4)
    else:
        from diffusers import ZImagePipeline
        pipe = ZImagePipeline.from_pretrained("Tongyi-MAI/Z-Image-Turbo", torch_dtype=torch.bfloat16,
                                              low_cpu_mem_usage=False)
        pipe.enable_model_cpu_offload()
        size = dict(height=1280, width=720)
        extra = dict(guidance_scale=0.0, num_inference_steps=9)
    from PIL import Image
    for nid, s in jobs.items():
        prompt = f"{s['image_prompt']}. Style: {spec['style']}"
        refs = []
        if a.model == "klein":
            for r in s.get("refs", []):
                f = Path(a.refs_dir) / f"{r}.png"
                if f.exists():
                    refs.append(Image.open(f).convert("RGB"))
        for k in range(a.variants):
            dest = out / f"{nid}_v{k + 1}.png"
            if dest.exists():
                continue
            t0 = time.time()
            g = torch.Generator("cpu").manual_seed(a.seed + k)
            kw = dict(prompt=prompt, generator=g, **size, **extra)
            if refs:
                try:
                    img = pipe(image=refs if len(refs) > 1 else refs[0], **kw).images[0]
                except Exception as e:  # noqa: BLE001  (multi-image call is not documented for local use)
                    print("  reference call failed, retrying with the first reference only:", e)
                    img = pipe(image=refs[0], **kw).images[0]
            else:
                img = pipe(**kw).images[0]
            img.save(dest)
            timing[dest.name] = round(time.time() - t0, 1)
            print(f"  {dest.name}: {timing[dest.name]}s" + (f" (refs: {len(refs)})" if refs else ""), flush=True)
            torch.cuda.empty_cache()
    (out / "timing.json").write_text(json.dumps(timing, indent=2))
    del pipe
    gc.collect()
    torch.cuda.empty_cache()
    print("done ->", out)


if __name__ == "__main__":
    main()
