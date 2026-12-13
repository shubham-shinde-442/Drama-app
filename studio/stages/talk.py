"""Stage talk: Wan 2.2 speech-to-video (S2V 14B, fp8) in ComfyUI. The mouth and face follow the shot's voice line.

  python -m studio.stages.talk --episode episodes/room-12/e01 --shots s01,s03 --prep --voices-dir out/voice_test/gen_out/clone   # on the Mac
  python -m studio.stages.talk --episode episodes/room-12/e01 --shots s01,s03 --auto-pick [--dry-run]                          # on the GPU

Input per shot: the Qwen-Image-Edit keyframe (sNN_qe_v1.png) and work/talk/audio/sNN.wav. --prep builds that wav on the Mac
(ffmpeg): the shot's dialogue lines placed at their `start` times on silence, padded or cut to exactly one 77-frame chunk
(4.8125 s at 16 fps). Output: work/talk/sNN_s2v_hr_v1.mp4, 640x1120, 75 frames (the first 2 are cut), no audio track (the assembler mixes the voice).
Settings from the official ComfyUI template (read 2026-12-12): 20 steps, cfg 6, uni_pc/simple, shift 8; no speed LoRA (the template
warns it costs motion and quality). Only one chunk, so shots must be 4.8 s or shorter (all of Room 12 e01 is).
TEST ONLY until the owner has judged lip movement, skin and identity on 2 shots.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from studio import core
from studio.stages import _comfy
from studio.stages.motion import hold_expression, negative_prompt

STAGE = "talk"
WORKFLOW = "s2v_wan22"
MODEL = "Comfy-Org/Wan_2.2_ComfyUI_Repackaged (wan2.2_s2v_14B_fp8_scaled + wav2vec2_large_english_fp16)"
SIZE = (640, 1120)                                              # more pixels on the face than 480x832 (the first test drifted at ~100 px wide)
DROP_FIRST = 2                                                  # the first decoded frames are over-baked (template note): cut in the workflow
FRAMES, FPS = 77, 16
CHUNK_S = FRAMES / FPS
BASE_SEED = 7000
SPEAK = (" Eyes open and steady, blinking only occasionally; eyebrows and cheeks barely move; the lips and jaw move naturally with the words; "
         "the head stays almost still.")


def audio_path(episode_dir, shot_id: str) -> Path:
    return core.episode_paths(episode_dir).work(STAGE) / "audio" / f"{shot_id}.wav"


def prep_audio(episode_dir, shots=None, *, voices_dir) -> list[Path]:
    """Build work/talk/audio/sNN.wav for each shot that has dialogue (Mac side, needs ffmpeg and the voice takes)."""
    episode = core.load_episode(episode_dir)
    out = []
    for s in core.select_shots(episode, shots):
        lines = s.get("dialogue", [])
        if not lines:
            continue
        wavs = [Path(voices_dir) / f"e{episode['episode']:02d}_{s['id']}_{j}.wav" for j in range(len(lines))]
        missing = [w.name for w in wavs if not w.is_file()]
        if missing:
            raise core.StudioError(f"{s['id']}: missing voice take(s) {missing} in {voices_dir}")
        if float(s["duration"]) > CHUNK_S:
            raise core.StudioError(f"{s['id']} is {s['duration']} s: one S2V chunk is {CHUNK_S:.2f} s")
        dest = audio_path(episode_dir, s["id"])
        dest.parent.mkdir(parents=True, exist_ok=True)
        cmd = ["ffmpeg", "-y", "-loglevel", "error"]
        for w in wavs:
            cmd += ["-i", str(w)]
        parts = [f"[{i}:a]aresample=16000,aformat=channel_layouts=mono,adelay={int(float(ln.get('start', 0)) * 1000)}[a{i}]" for i, ln in enumerate(lines)]
        mix = "".join(f"[a{i}]" for i in range(len(lines)))
        flt = ";".join(parts) + f";{mix}amix=inputs={len(lines)}:normalize=0,apad=whole_dur={CHUNK_S},atrim=0:{CHUNK_S}[o]"
        cmd += ["-filter_complex", flt, "-map", "[o]", str(dest)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode:
            raise core.StudioError(f"ffmpeg failed for {s['id']}: {r.stderr.strip()[-300:]}")
        out.append(dest)
    return out


def ref_path(episode_dir, shot_id: str) -> Path:
    return core.episode_paths(episode_dir).work(STAGE) / "ref" / f"{shot_id}.png"


def prep_refs(episode_dir, frames: dict) -> list[Path]:
    """Tighter reference image per shot: crop the keyframe around the face so it fills more of the frame.
    frames = {shot: (face centre x, face centre y, face height)} in keyframe pixels; the crop is face_h / 0.30 tall, 9:16,
    face centre at 35% of the crop height. Written to work/talk/ref/sNN.png at the clip size (Mac side, Pillow only)."""
    from PIL import Image
    ep = core.episode_paths(episode_dir)
    out = []
    for sid, (cx, cy, fh) in frames.items():
        src = ep.work("keyframes") / f"{sid}_qe_v1.png"
        if not src.is_file():
            raise core.StudioError(f"{sid}: no keyframe {src.name}")
        im = Image.open(src).convert("RGB")
        h = min(int(fh / 0.30), im.height)
        w = int(h * SIZE[0] / SIZE[1])
        x0 = max(0, min(im.width - w, int(cx - w / 2)))
        y0 = max(0, min(im.height - h, int(cy - 0.35 * h)))
        dest = ref_path(episode_dir, sid)
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.crop((x0, y0, x0 + w, y0 + h)).resize(SIZE, Image.LANCZOS).save(dest)
        out.append(dest)
    return out


def plan(episode_dir, shots=None, *, auto_pick=False, force=False, strict=True) -> list[core.GPUJob]:
    episode = core.load_episode(episode_dir)
    ep = core.episode_paths(episode_dir)
    order = {s["id"]: i for i, s in enumerate(episode["shots"])}
    jobs = []
    for s in core.select_shots(episode, shots):
        if not s.get("dialogue"):
            continue
        key = ep.work("keyframes") / f"{s['id']}_qe_v1.png" if auto_pick else core.get_pick(episode_dir, "keyframes", s["id"], required=strict)
        if ref_path(episode_dir, s["id"]).is_file():
            key = ref_path(episode_dir, s["id"])                      # the tighter crop made by --prep --frame
        wav = audio_path(episode_dir, s["id"])
        name, seed = f"{s['id']}_s2v_hr_v1.mp4", BASE_SEED + 100 * order[s["id"]] + 1
        prompt = s["motion_prompt"] + SPEAK + hold_expression(s)
        jobs.append(core.GPUJob(
            stage=STAGE, shot=s["id"], outputs=[name], host=core.current_host(), model=MODEL, seed=seed, workflow=WORKFLOW, est_vram_gb=24.0,
            inputs={"keyframe": str(key), "audio": str(wav), "motion_prompt": prompt, "auto_picked": auto_pick},
            note="" if wav.is_file() else "no audio yet: run --prep on the Mac and push the episode",
            params={"size": list(SIZE), "frames": FRAMES, "drop_first": DROP_FIRST, "fps": FPS, "steps": 20, "cfg": 6.0, "shift": 8.0, "sampler": "uni_pc",
                    "substitute": {"@Prompt.text": prompt, "@Negative.text": negative_prompt() + (
                                       ", smiling, laughing, grinning, exaggerated expression, theatrical acting, grimace, wide eyes, crying, shouting" if hold_expression(s) else ""),
                                   "@Size.width": SIZE[0], "@Size.height": SIZE[1], "@Size.length": FRAMES, "@Seed.seed": seed,
                                   "@Save.filename_prefix": f"studio/{ep.series_id}_{episode['episode']:02d}_{s['id']}_s2v"}}))
        _comfy.mark_fresh(episode_dir, STAGE, jobs[-1], force=force)
    return jobs


def run(episode_dir, shots=None, *, dry_run=False, force=False, auto_pick=False) -> dict:
    jobs = plan(episode_dir, shots, auto_pick=auto_pick, force=force, strict=not dry_run)
    if dry_run:
        return {"jobs": [j.to_dict() for j in jobs]}
    return _comfy.execute(episode_dir, STAGE, jobs, model=MODEL,
                          uploads=lambda j: {"@Ref image.image": j.inputs["keyframe"], "@Voice.audio": j.inputs["audio"]}, timeout=5400)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.stages.talk", description=__doc__.splitlines()[0])
    ap.add_argument("--episode", required=True)
    ap.add_argument("--shots")
    ap.add_argument("--prep", action="store_true", help="Mac side: build work/talk/audio/sNN.wav from --voices-dir, then stop")
    ap.add_argument("--voices-dir", help="folder of e01_sNN_<n>.wav takes (with --prep)")
    ap.add_argument("--frame", action="append", default=[], metavar="SHOT=CX,CY,FACE_H", help="with --prep: crop that shot's keyframe tight around the face, e.g. s01=440,490,300")
    ap.add_argument("--auto-pick", action="store_true", help="TEST ONLY: use keyframe sNN_qe_v1.png without owner review")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    try:
        shots = core.parse_shots_arg(a.shots)
        if a.prep:
            if not a.voices_dir:
                raise core.StudioError("--prep needs --voices-dir")
            frames = {k: tuple(int(x) for x in v.split(",")) for k, v in (f.split("=") for f in a.frame)}
            for p in prep_audio(a.episode, shots, voices_dir=a.voices_dir) + prep_refs(a.episode, frames):
                print(f"prepared {p}")
            return 0
        res = run(a.episode, shots, dry_run=a.dry_run, force=a.force, auto_pick=a.auto_pick)
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if a.dry_run:
        for j in res["jobs"]:
            print(core.GPUJob(**j).describe())
    else:
        print(json.dumps(res, indent=2))
    return 1 if res.get("failed") else 0


if __name__ == "__main__":
    sys.exit(main())
