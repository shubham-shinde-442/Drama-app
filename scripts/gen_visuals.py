#!/usr/bin/env python3
"""Generate stills (FLUX.1-schnell) and clips (Wan 2.2 TI2V-5B) from shots.json on a local NVIDIA GPU.

Meant for a 24 GB card (e.g. RTX PRO 4000 Blackwell). Resumable: existing files are skipped unless --force.
Outputs: <out>/stills/sNN.png, <out>/clips/sNN.mp4, <out>/timing.json  -> copy into assets/stills and assets/clips.

Examples:
  python scripts/gen_visuals.py --stills-only --only s01,s02      # quick test of two stills
  python scripts/gen_visuals.py                                   # everything
  python scripts/gen_visuals.py --clips-only --wan-size 704x1280  # higher-res clips (more VRAM)
FLUX.1-schnell is gated: accept its terms on Hugging Face and set HF_TOKEN (or run `hf auth login`).
"""
import argparse
import gc
import json
import time
from pathlib import Path

import ftfy  # noqa: F401  (import before diffusers so the Wan pipeline finds it)
import torch

NEGATIVE = ("static image, frozen, no motion, still frame, blurry, distorted face, extra fingers, watermark, subtitles, text overlay, jitter, low quality, deformed, morphing face")


def size(s):
    w, h = s.lower().split("x")
    return int(w), int(h)


def free():
    gc.collect()
    torch.cuda.empty_cache()


def make_stills(shots, spec, a, d, timing):
    from diffusers import BitsAndBytesConfig as DBnB, FluxPipeline, FluxTransformer2DModel
    from transformers import BitsAndBytesConfig as TBnB, T5EncoderModel
    # With --variants N, each shot gets N stills named sNN_v1.png ... (seeds seed, seed+1, ...);
    # pick one and save/copy it as sNN.png, which the clip stage uses.
    jobs = []
    for s in shots:
        for k in range(a.variants):
            name = f"{s['id']}.png" if a.variants == 1 else f"{s['id']}_v{k + 1}.png"
            if a.force or not (d / name).exists():
                jobs.append((s, name, a.seed + k))
    if not jobs:
        print("stills: nothing to do")
        return
    fid = "black-forest-labs/FLUX.1-schnell"
    kw = dict(load_in_8bit=True) if a.flux_quant == "8bit" else dict(
        load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.bfloat16)
    tf = FluxTransformer2DModel.from_pretrained(
        fid, subfolder="transformer", quantization_config=DBnB(**kw), torch_dtype=torch.bfloat16)
    t5 = T5EncoderModel.from_pretrained(
        fid, subfolder="text_encoder_2", quantization_config=TBnB(**kw), torch_dtype=torch.bfloat16)
    pipe = FluxPipeline.from_pretrained(fid, transformer=tf, text_encoder_2=t5, torch_dtype=torch.bfloat16)
    pipe.enable_model_cpu_offload()
    pipe.vae.enable_tiling()
    w, h = size(a.still_size)
    for s, name, seed in jobs:
        t0 = time.time()
        img = pipe(prompt=f"{s['image_prompt']}. Style: {spec['style']}", width=w, height=h,
                   num_inference_steps=4, guidance_scale=0.0, max_sequence_length=256,
                   generator=torch.Generator("cpu").manual_seed(seed)).images[0]
        img.save(d / name)
        timing["stills"][name] = round(time.time() - t0, 1)
        print(f"still {name}: {timing['stills'][name]}s", flush=True)
    del pipe, tf, t5
    free()


def make_clips(shots, a, stills_dir, d, timing):
    from diffusers import AutoencoderKLWan, WanImageToVideoPipeline
    from diffusers.utils import export_to_video
    from PIL import Image
    todo = [s for s in shots if a.force or not (d / f"{s['id']}{a.clip_suffix}.mp4").exists()]
    if not todo:
        print("clips: nothing to do")
        return
    wid = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    vae = AutoencoderKLWan.from_pretrained(wid, subfolder="vae", torch_dtype=torch.float32)
    pipe = WanImageToVideoPipeline.from_pretrained(wid, vae=vae, torch_dtype=torch.bfloat16)
    pipe.enable_model_cpu_offload()
    try:  # decode the video in tiles: the last step of a 704x1280 clip ran out of memory without it
        pipe.vae.enable_tiling()
    except Exception as e:  # noqa: BLE001
        print("vae tiling not available:", e)
    w, h = size(a.wan_size)
    for s in todo:
        src = next((p for p in (stills_dir / f"{s['id']}.png", stills_dir / f"{s['id']}.jpg") if p.exists()), None)
        if not src:
            print(f"clip {s['id']}: no still, skipped")
            continue
        t0 = time.time()
        frames = pipe(image=Image.open(src).convert("RGB").resize((w, h)), prompt=s["motion_prompt"],
                      negative_prompt=NEGATIVE, height=h, width=w, num_frames=a.frames,
                      num_inference_steps=a.steps, guidance_scale=5.0,
                      generator=torch.Generator("cpu").manual_seed(a.seed)).frames[0]
        export_to_video(frames, str(d / f"{s['id']}{a.clip_suffix}.mp4"), fps=24)
        key = f"{s['id']}{a.clip_suffix}"
        timing["clips"][key] = round(time.time() - t0, 1)
        print(f"clip {key} ({w}x{h}, {a.frames} frames, {a.steps} steps): {timing['clips'][key]}s", flush=True)
        free()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots", default="shots.json")
    ap.add_argument("--out", default="gen_out")
    ap.add_argument("--only", default="", help="comma-separated shot ids, e.g. s01,s02")
    ap.add_argument("--stills-only", action="store_true")
    ap.add_argument("--clips-only", action="store_true")
    ap.add_argument("--force", action="store_true", help="regenerate existing files")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--flux-quant", choices=["8bit", "4bit"], default="4bit",
                    help="FLUX bf16 (~24 GB) does not fit a 24 GB card; 8bit ALSO ran out of memory on a 24 GB card, so 4bit is the default")
    ap.add_argument("--still-size", default="768x1344")
    ap.add_argument("--wan-size", default="576x1024", help="WxH, multiples of 32 (official 720p = 704x1280)")
    ap.add_argument("--frames", type=int, default=73, help="4k+1; 73 ~ 3 s, 97 ~ 4 s, 121 ~ 5 s @ 24 fps")
    ap.add_argument("--steps", type=int, default=30)
    ap.add_argument("--variants", type=int, default=1, help="stills per shot (sNN_v1.png, ...); pick one as sNN.png")
    ap.add_argument("--clip-suffix", default="", help="e.g. _hr: writes sNN_hr.mp4 so test clips keep the real ones")
    a = ap.parse_args()

    assert torch.cuda.is_available(), "no CUDA GPU visible to PyTorch"
    print("GPU:", torch.cuda.get_device_name(0), "| torch", torch.__version__)
    spec = json.loads(Path(a.shots).read_text())
    only = {x for x in a.only.split(",") if x}
    shots = [s for s in spec["shots"] if not only or s["id"] in only]
    out = Path(a.out)
    sd, cd = out / "stills", out / "clips"
    sd.mkdir(parents=True, exist_ok=True)
    cd.mkdir(parents=True, exist_ok=True)
    tpath = out / "timing.json"
    timing = json.loads(tpath.read_text()) if tpath.exists() else {"stills": {}, "clips": {}}
    try:
        if not a.clips_only:
            make_stills(shots, spec, a, sd, timing)
        if not a.stills_only:
            make_clips(shots, a, sd, cd, timing)
    finally:
        tpath.write_text(json.dumps(timing, indent=2))
    print("done ->", out)


if __name__ == "__main__":
    main()
