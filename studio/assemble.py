"""Assemble: turn an episode's shots into one finished 9:16 video. FFmpeg + Pillow, no ML: runs on the Mac or a GPU box.

  .venv/bin/python -m studio.assemble episodes/room-12/e01 --voices-dir out/voice_test/gen_out/clone [--auto-pick] [--captions burn]

Per shot the visual is, in this order: the owner's pick (picks.json: upscale, motion, keyframes), then with --auto-pick (TESTS ONLY,
unreviewed) the newest output whose inputs are tracked, else a labelled PLACEHOLDER card. Then: voices and synthesised sound under it,
a film finish (slight contrast, vignette, mild sharpen, grain LAST), a burned-in AI label (corner chip, larger notice for the first 3 s,
end card), Rec.709 colour tags set explicitly, loudness normalised. Writes episodes/<series>/<ep>/out/<series>_eNN.mp4, a .vtt (always)
and a .json provenance record (which file fed each shot, sha256, settings). The label says TEST ONLY unless --publishable (CLAUDE.md).

Not done here: frame interpolation (RIFE; clips are 16 fps and are blended up to 30 fps, which can look soft), C2PA signing, platform encode
checks. The loudness target (-14 LUFS) is unverified.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

from studio import animatic, core

END_CARD_S = 2.5
LABEL_FIRST_S = 3.0
END_TEXT = ("Fiction. Characters, faces and voices are AI-generated.", "Any resemblance to real people is coincidental.")
LOWER_THIRD = "AI-generated fiction"
GRADES = {"film": "eq=contrast=1.04:saturation=0.95,vignette=PI/6,unsharp=5:5:0.4:5:5:0.0,noise=alls={grain}:allf=t+u", "off": "null"}
COLOUR_TAGS = "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv,format=yuv420p"


def _sha(path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _tracked(manifest: dict, shot: str, name: str) -> bool:
    return any(e.get("file") == name and e.get("fingerprint") for e in manifest.get(shot, []))


def pick_sources(episode_dir, shots: list[dict], *, auto_pick: bool = False, no_upscale: bool = False) -> dict:
    """{shot id: {'mode': 'upscale'|'motion'|'keyframe'|'placeholder', 'file': Path|None, 'chosen_by': 'owner'|'auto'|None}}."""
    ep = core.episode_paths(episode_dir)
    picks = core.read_picks(episode_dir)
    out = {}
    for s in shots:
        sid, found = s["id"], None
        for stage, mode in (("upscale", "upscale"), ("motion", "motion"), ("keyframes", "keyframe")):
            if no_upscale and stage == "upscale":
                continue
            name = picks.get(stage, {}).get(sid)
            if name and (ep.work(stage) / name).is_file():
                found = {"mode": mode, "file": ep.work(stage) / name, "chosen_by": "owner"}
                break
        if not found and auto_pick:
            for stage, mode, pats in (("upscale", "upscale", (f"{sid}_*_up.mp4",)), ("motion", "motion", (f"{sid}_*.mp4",)),
                                      ("keyframes", "keyframe", (f"{sid}_qe_v1.png", f"{sid}_v1.png"))):
                if no_upscale and stage == "upscale":
                    continue
                man = core.read_manifest(episode_dir, stage)
                cands = [f for pat in pats for f in sorted(ep.work(stage).glob(pat)) if _tracked(man, sid, f.name)]
                if cands:
                    found = {"mode": mode, "file": max(cands, key=lambda f: f.stat().st_mtime), "chosen_by": "auto"}
                    break
        out[sid] = found or {"mode": "placeholder", "file": None, "chosen_by": None}
    return out


def _png_text(path, lines, size, y, build_ov, box=True):
    from PIL import Image, ImageDraw
    img = Image.new("RGBA", (1080, 1920), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = build_ov.font(size)
    widest = max(d.textlength(t, font=f) for t in lines)
    if box:
        d.rounded_rectangle((540 - widest / 2 - 30, y - 10, 540 + widest / 2 + 30, y + len(lines) * int(size * 1.35) + 10), radius=18, fill=(0, 0, 0, 170))
    for i, t in enumerate(lines):
        d.text((540, y + i * int(size * 1.35) + size // 2), t, font=f, fill="white", anchor="mm")
    img.save(path)


def assemble(episode_dir, *, voices_dir=None, voices: bool = True, auto_pick: bool = False, captions: str = "none", size=(1080, 1920),
             fps: int = 30, fps_mode: str = "blend", grain: int = 10, crf: int = 20, max_mbps: float = 8.0, lufs: float = -14.0, grade: str = "film",
             sound: bool = True, end_card: bool = True, publishable: bool = False, no_upscale: bool = False) -> dict:
    ep = core.episode_paths(episode_dir)
    episode = core.load_episode(episode_dir)
    build, ov = animatic._load_pipeline()
    W, H = size
    shots = episode["shots"]
    sources = pick_sources(episode_dir, shots, auto_pick=auto_pick, no_upscale=no_upscale)
    ep.out.mkdir(parents=True, exist_ok=True)
    stem = f"{ep.series_id}_e{episode['episode']:02d}"
    final = ep.out / f"{stem}.mp4"

    with tempfile.TemporaryDirectory(prefix="assemble_") as tmp:
        work = Path(tmp)
        vo = animatic.synth_voices(episode, work, build, voices, voices_dir)
        segs, starts, clock, log, cues = [], {}, 0.0, [], []
        for i, s in enumerate(shots):
            sid, dur, src = s["id"], float(s["duration"]), sources[s["id"]]
            starts[sid] = clock
            n = round(dur * fps)
            seg = work / f"seg_{sid}.mp4"
            cmd = ["ffmpeg", "-y", "-loglevel", "error"]
            if src["mode"] in ("upscale", "motion"):
                conv = f"framerate=fps={fps}" if fps_mode == "blend" else f"fps={fps}"
                cmd += ["-i", str(src["file"])]
                vf = (f"[0:v]scale={W}:{H}:flags=lanczos:force_original_aspect_ratio=increase,crop={W}:{H},{conv},"
                      f"tpad=stop_mode=clone:stop_duration={dur},trim=duration={dur},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v]")
            else:
                img = src["file"]
                if src["mode"] == "placeholder":
                    img = work / f"{sid}_card.png"
                    ov.placeholder_card(img, i, sid, s["action"], dur)
                cmd += ["-i", str(img)]
                vf = (f"[0:v]scale={int(W * 1.5)}:{int(H * 1.5)}:force_original_aspect_ratio=increase,crop={int(W * 1.5)}:{int(H * 1.5)},"
                      f"zoompan={build.motion_expr(i, n)}:d={n}:s={W}x{H}:fps={fps},setsar=1,format=yuv420p[v]")
            cmd += ["-filter_complex", vf, "-map", "[v]", "-an", "-r", str(fps), "-t", f"{dur:.3f}", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", str(seg)]
            build.sh(cmd)
            segs.append(seg)
            for j, ln in enumerate(s.get("dialogue", [])):
                a = clock + ln["start"]
                cues.append((a, min(clock + dur, a + vo[(sid, j)][1] + 0.15), ln["line"], ln["speaker"]))
            log.append({"shot": sid, "mode": src["mode"], "chosen_by": src["chosen_by"], "duration_s": dur,
                        "file": src["file"].name if src["file"] else None, "sha256": _sha(src["file"]) if src["file"] else None})
            clock += dur
        total = clock
        if end_card:
            from PIL import Image
            card = work / "end.png"
            Image.new("RGB", (1080, 1920), (14, 8, 18)).save(card)
            _png_text_card(card, END_TEXT, ov)
            seg = work / "seg_end.mp4"
            build.sh(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", str(card), "-vf", f"scale={W}:{H},fps={fps},format=yuv420p",
                      "-t", str(END_CARD_S), "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", str(seg)])
            segs.append(seg)
            total += END_CARD_S
        (work / "list.txt").write_text("".join(f"file '{p}'\n" for p in segs))
        joined = work / "joined.mp4"
        build.sh(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(work / "list.txt"), "-c", "copy", str(joined)])
        # sound: voices, then sfx and bed
        muxed = work / "muxed.mp4"
        build.sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(joined), "-i", str(animatic.voice_track(shots, vo, starts, total, work, build)),
                  "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(muxed)])
        mixed = muxed
        if sound:
            events, cfg = animatic.sound_plan(shots, starts, build)
            mixed = work / "mixed.mp4"
            build.mix_sound(muxed, mixed, total, cfg, events)
        # final pass: finish, grain, overlays (label stays sharp: added after the grain), colour tags, loudness
        label = "AI-GENERATED" + ("" if publishable else " · TEST ONLY")
        ov.label_png(work / "label.png", label)
        _png_text(work / "lower.png", [LOWER_THIRD], 54, 340, ov)       # top, under the corner chip: clear of burned-in captions
        inputs, chain = ["-i", str(mixed), "-i", str(work / "label.png"), "-i", str(work / "lower.png")], [f"[0:v]{GRADES[grade].format(grain=grain)}[g0]"]
        chain += [f"[1:v]scale={W}:{H}[l1]", f"[2:v]scale={W}:{H}[l2]", "[g0][l1]overlay=0:0[g1]", f"[g1][l2]overlay=0:0:enable='lt(t,{LABEL_FIRST_S})'[g2]"]
        last = "g2"
        if captions == "burn":
            for k, (a, b, text, _) in enumerate(cues):
                png = work / f"cap{k}.png"
                ov.caption_png(png, text)
                inputs += ["-i", str(png)]
                chain += [f"[{3 + k}:v]scale={W}:{H}[c{k}]", f"[{last}][c{k}]overlay=0:0:enable='between(t,{a:.3f},{b:.3f})'[o{k}]"]
                last = f"o{k}"
        chain.append(f"[{last}]{COLOUR_TAGS}[v]")
        m = build.measure_loudness(mixed, lufs)
        silent = not all(math.isfinite(float(m[k])) for k in ("input_i", "input_tp", "input_thresh", "target_offset"))
        af = "aresample=48000" if silent else (f"loudnorm=I={lufs}:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
              f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000,alimiter=limit=0.80:attack=5:release=60:level=0")   # silent audio has no measurable loudness: leave it alone
        build.sh(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(chain), "-map", "[v]", "-map", "0:a", "-af", af,
                  "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-profile:v", "high",
                  *(["-maxrate", f"{max_mbps:g}M", "-bufsize", f"{2 * max_mbps:g}M"] if max_mbps else []),
                  "-x264-params", "colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off", "-r", str(fps),
                  "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(final)])

    def ts(x):
        h, r = divmod(x, 3600); mi, sec = divmod(r, 60)
        return f"{int(h):02d}:{int(mi):02d}:{sec:06.3f}"
    final.with_suffix(".vtt").write_text("WEBVTT\n\n" + "".join(
        f"{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n" for i, (a, b, t, _) in enumerate(cues, 1)), encoding="utf-8")
    ffv = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout.splitlines()[0]
    meta = {"episode": stem, "date": date.today().isoformat(), "file": final.name, "total_s": round(total, 2), "label": label,
            "test_only": not publishable, "shots": log, "voices": str(voices_dir) if voices_dir else ("kokoro" if voices else "none"),
            "settings": {"size": [W, H], "fps": fps, "fps_mode": fps_mode, "grade": grade, "grain": grain, "crf": crf, "max_mbps": max_mbps, "lufs": lufs,
                         "captions": captions, "end_card": end_card, "sound": sound},
            "ffmpeg": ffv, "not_done": ["frame interpolation (RIFE)", "C2PA signing", "platform encode check"]}
    final.with_suffix(".json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return meta


def _png_text_card(path, lines, build_ov):
    from PIL import Image, ImageDraw
    img = Image.open(path).convert("RGB")
    d = ImageDraw.Draw(img)
    f = build_ov.font(46)
    for i, t in enumerate(lines):
        words, row, y = t.split(), "", 880 + i * 160
        for w in words:
            trial = f"{row} {w}".strip()
            if d.textlength(trial, font=f) > 900:
                d.text((540, y), row, font=f, fill="white", anchor="mm"); y += 62; row = w
            else:
                row = trial
        d.text((540, y), row, font=f, fill="white", anchor="mm")
    img.save(path)


def run(episode_dir, shots=None, *, dry_run=False, force=False, variants=None) -> dict:
    """Stage entry point (studio.run --stages assemble). Uses the owner's picks only; env STUDIO_VOICES_DIR names the voice files and
    STUDIO_AUTO_PICK=1 is the test shortcut. For other options use the CLI."""
    episode = core.load_episode(episode_dir)
    ep = core.episode_paths(episode_dir)
    name = f"{ep.series_id}_e{episode['episode']:02d}.mp4"
    if dry_run:
        srcs = pick_sources(episode_dir, episode["shots"], auto_pick=os.environ.get("STUDIO_AUTO_PICK") == "1")
        modes = sorted({v["mode"] for v in srcs.values()})
        note = "placeholder cards for shots without a pick" if "placeholder" in modes else ""
        return {"jobs": [core.GPUJob(stage="assemble", shot=None, outputs=[name], host=core.current_host(), note=note or ", ".join(modes),
                                     skip=False, params={"sources": {k: v["mode"] for k, v in srcs.items()}}).to_dict()]}
    meta = assemble(episode_dir, voices_dir=os.environ.get("STUDIO_VOICES_DIR") or None, auto_pick=os.environ.get("STUDIO_AUTO_PICK") == "1")
    return {"done": [meta["file"]], "total_s": meta["total_s"]}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.assemble", description=__doc__.splitlines()[0])
    ap.add_argument("episode")
    ap.add_argument("--voices-dir", help="folder of <e01_s01_0>.wav files (voice test output); missing lines fall back to Kokoro")
    ap.add_argument("--no-voice", action="store_true")
    ap.add_argument("--auto-pick", action="store_true", help="TESTS ONLY: newest tracked output per shot, without owner picks")
    ap.add_argument("--captions", choices=["none", "burn"], default="none", help="burn English captions in (a .vtt is always written)")
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--fps-mode", choices=["blend", "dup"], default="blend")
    ap.add_argument("--grade", choices=list(GRADES), default="film")
    ap.add_argument("--grain", type=int, default=10)
    ap.add_argument("--crf", type=int, default=20)
    ap.add_argument("--max-mbps", type=float, default=8.0, help="video bitrate ceiling in Mbit/s (0 = none). Grain is expensive: crf 18 without a cap made 163 MB for 75 s at 540x960")
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--no-sound", action="store_true")
    ap.add_argument("--no-upscale", action="store_true", help="use the 480x832 motion clips with a Lanczos resize (SeedVR2 makes cracked skin on faces)")
    ap.add_argument("--no-end-card", action="store_true")
    ap.add_argument("--publishable", action="store_true", help="drop TEST ONLY from the label (only when every asset's terms are verified)")
    a = ap.parse_args(argv)
    w, h = (int(x) for x in a.size.lower().split("x"))
    try:
        meta = assemble(a.episode, voices_dir=a.voices_dir, voices=not a.no_voice, auto_pick=a.auto_pick, captions=a.captions, size=(w, h),
                        fps=a.fps, fps_mode=a.fps_mode, grain=a.grain, crf=a.crf, max_mbps=a.max_mbps, lufs=a.lufs, grade=a.grade, sound=not a.no_sound,
                        end_card=not a.no_end_card, publishable=a.publishable, no_upscale=a.no_upscale)
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    modes = {}
    for sh in meta["shots"]:
        modes[sh["mode"]] = modes.get(sh["mode"], 0) + 1
    print(f"wrote out/{meta['file']} ({meta['total_s']} s, label: {meta['label']}); shot sources: {modes}")
    if modes.get("placeholder"):
        print("PLACEHOLDER cards stand in for shots without a pick or a tracked output. This is not a finished episode.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
