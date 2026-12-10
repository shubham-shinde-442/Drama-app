"""Animatic A0 (gate G3 in docs/SERIES_PIPELINE_PLAN.md): a Mac-only timed cut of an episode.

  .venv/bin/python -m studio.animatic episodes/room-12/e01 [--no-voice]

One storyboard card per shot (no AI pictures yet), temporary Kokoro voices, FFmpeg-synthesised
sound effects and a rain bed, captions timed to the spoken lines. It exists so the owner can watch
the pacing cold BEFORE any GPU time is spent, and it measures each line's real spoken length against
its shot (the 2.5 words/s estimate in preflight is only a guess).

Writes episodes/<series>/<ep>/animatic/animatic_vK.mp4 (write-once) and animatic.json (hash of
episode.json, shot timings, overruns). It never approves anything: the owner records approval
with `python -m studio.approvals approve <episode> animatic --reviewer <name>`.
Temporary voices are placeholders, not the designed voices from the bible.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

from studio import approvals, core, preflight

REPO = Path(__file__).resolve().parent.parent
FPS, W, H = 30, 1080, 1920
TEMP_VOICES = {"mara": "af_heart", "ellis": "am_michael", "jonah": "am_onyx", "warden": "bm_george"}  # Kokoro, Apache-2.0
SOFT_WORDS = ("whisper", "quiet", "small", "thin", "broken", "cracked", "trembling", "hollow")
TAIL = 0.15
LOC_COLOURS = {  # (top, bottom) backgrounds per location id; unknown ids fall back to DEFAULT
    "roof": ((18, 24, 44), (60, 18, 52)), "stairwell": ((20, 26, 32), (44, 22, 46)),
    "hotel_corridor": ((70, 36, 14), (28, 14, 14)), "ellis_garage": ((46, 34, 20), (20, 16, 18)),
    "mara_flat": ((38, 20, 36), (16, 12, 22))}
DEFAULT_COLOURS = ((20, 20, 30), (40, 20, 40))
EXTRA_SFX = {  # synthesised like pipeline/build.py SFX; no samples, no licences
    "footsteps": ("aevalsrc='sin(2*PI*75*t)*exp(-28*mod(t,0.5))*0.8':d=2.0:s=48000", 2.0),
    "door": ("anoisesrc=d=0.5:c=brown:a=0.9:r=48000,lowpass=f=420,afade=t=out:d=0.5", 0.5),
    "wind": ("anoisesrc=d=2.5:c=pink:a=0.25:r=48000,lowpass=f=900,tremolo=f=0.4:d=0.5", 2.5)}


def _load_pipeline():
    """Import pipeline/build.py and pipeline/overlays.py (not packages) without running them."""
    sys.path.insert(0, str(REPO / "pipeline"))
    spec = importlib.util.spec_from_file_location("pipeline_build", REPO / "pipeline" / "build.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.SFX.update(EXTRA_SFX)
    return mod, sys.modules["overlays"]


def segments(shot: dict, voice_len: list[float]) -> list[tuple[float, float, dict | None]]:
    """Split a shot into (start, end, active line or None) so captions appear only while spoken."""
    dur, marks = shot["duration"], []
    for ln, v in zip(shot.get("dialogue", []), voice_len):
        marks.append((ln["start"], min(dur, ln["start"] + v + TAIL), ln))
    marks.sort(key=lambda m: m[0])
    segs, t = [], 0.0
    for a, b, ln in marks:
        a = max(a, t)
        if a > t:
            segs.append((t, a, None))
        if b > a:
            segs.append((a, b, ln))
            t = b
    if t < dur:
        segs.append((t, dur, None))
    return segs


def card_png(path, ov, episode, shot, index, start, total, line):
    from PIL import Image, ImageDraw
    import numpy as np
    top, bot = LOC_COLOURS.get(shot["location"], DEFAULT_COLOURS)
    t = np.linspace(0, 1, H)[:, None, None]
    img = Image.fromarray(np.repeat((np.array(top) * (1 - t) + np.array(bot) * t).astype("uint8"), W, axis=1)).convert("RGB")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((150, 230, 150 + 560, 292), radius=14, fill=(0, 0, 0))
    d.text((170, 261), "AI-GENERATED · ANIMATIC", font=ov.font(34), fill="white", anchor="lm")
    d.text((W // 2, 420), f"EP {episode['episode']}  ·  {shot['id']}", font=ov.font(110), fill="white", anchor="mm")
    d.text((W // 2, 530), f"{shot['kind'].upper()}  ·  {shot['beat'].upper()}  ·  {shot['duration']:.1f}s",
           font=ov.font(46), fill=(210, 210, 210), anchor="mm")
    y = 680
    for text, size, colour in ((shot["camera"], 46, (255, 150, 190)),
                               (f"{shot['location']}  ·  {', '.join(shot['characters'])}", 42, (200, 220, 255)),
                               (shot["action"], 50, "white")):
        f = ov.font(size)
        for ln in ov.wrap(d, text, f, W - 200):
            d.text((W // 2, y), ln, font=f, fill=colour, anchor="mm")
            y += int(size * 1.35)
        y += 28
    # timeline: whole episode, this shot highlighted
    bx0, bx1, by = 120, W - 120, 1700
    d.rounded_rectangle((bx0, by, bx1, by + 14), radius=7, fill=(70, 70, 90))
    x0 = bx0 + (bx1 - bx0) * start / total
    x1 = bx0 + (bx1 - bx0) * (start + shot["duration"]) / total
    d.rounded_rectangle((x0, by - 6, max(x1, x0 + 8), by + 20), radius=9, fill=(255, 61, 129))
    d.text((W // 2, by + 64), f"{start:.1f}s – {start + shot['duration']:.1f}s of {total:.1f}s", font=ov.font(34),
           fill=(190, 190, 200), anchor="mm")
    if line:
        who = line["speaker"].upper() + (" (phone)" if line.get("delivery") == "phone" else
                                         " (off-screen)" if line.get("delivery") == "offscreen" else "")
        d.text((W // 2, 1290), who, font=ov.font(36), fill=(255, 150, 190), anchor="mm")
        f, yy = ov.font(64), 1370
        for ln in ov.wrap(d, line["line"], f, W - 160):
            d.text((W // 2, yy), ln, font=f, fill="white", anchor="mm", stroke_width=6, stroke_fill="black")
            yy += 88
    img.save(path)


def synth_voices(episode, work, build, enabled: bool, voices_dir=None):
    """Per line: (wav path or None, spoken length in s). Phone lines get the phone-line filter.

    With `voices_dir`, lines are taken from `<voices_dir>/e<EP>_<shot>_<n>.wav` (Qwen3-TTS voice test output);
    lines without a file there fall back to Kokoro.
    """
    out = {}
    for s in episode["shots"]:
        for j, ln in enumerate(s.get("dialogue", [])):
            key = (s["id"], j)
            ready = Path(voices_dir) / f"e{episode['episode']:02d}_{s['id']}_{j}.wav" if voices_dir else None
            if ready and ready.is_file():
                wav = ready
                if ln.get("delivery") == "phone":
                    fx = work / f"{s['id']}_{j}_phone.wav"
                    build.sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", build.AUDIO_FX["phone"], str(fx)])
                    wav = fx
                out[key] = (wav, build.probe_duration(wav))
                continue
            if not enabled:
                out[key] = (None, len(ln["line"].split()) / preflight.WORDS_PER_SEC)
                continue
            sys.path.insert(0, str(REPO / "pipeline"))
            import tts
            soft = any(w in ln.get("emotion", "") for w in SOFT_WORDS)
            wav = tts.synth(ln["line"], TEMP_VOICES.get(ln["speaker"], "af_heart"), work / "tts", speed=0.9 if soft else 1.0)
            if ln.get("delivery") == "phone":
                fx = work / f"{s['id']}_{j}_phone.wav"
                build.sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", build.AUDIO_FX["phone"], str(fx)])
                wav = fx
            out[key] = (wav, build.probe_duration(wav))
    return out


def voice_track(shots, vo, starts, total, work, build) -> Path:
    """One WAV of the whole episode: every spoken line delayed to its place on the timeline (off-screen lines a little quieter)."""
    lines = [(starts[s["id"]] + ln["start"], vo[(s["id"], j)][0], ln.get("delivery"))
             for s in shots for j, ln in enumerate(s.get("dialogue", [])) if vo[(s["id"], j)][0]]
    out = Path(work) / "voice.wav"
    if lines:
        cmd = ["ffmpeg", "-y", "-loglevel", "error"]
        for _, wav, _ in lines:
            cmd += ["-i", str(wav)]
        g = [f"[{n}]aformat=sample_rates=48000:channel_layouts=stereo,volume={0.8 if dl == 'offscreen' else 1.0},"
             f"adelay={int(at * 1000)}|{int(at * 1000)}[v{n}]" for n, (at, _, dl) in enumerate(lines)]
        g.append("".join(f"[v{n}]" for n in range(len(lines))) + f"amix=inputs={len(lines)}:duration=longest:normalize=0,"
                 f"apad=whole_dur={total:.3f}[a]")
        build.sh(cmd + ["-filter_complex", ";".join(g), "-map", "[a]", "-t", f"{total:.3f}", str(out)])
    else:
        build.sh(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"anullsrc=r=48000:cl=stereo:d={total:.3f}", str(out)])
    return out


def sound_plan(shots, starts, build):
    """(timed sound effects, bed levels): sfx names the synthesiser knows, at the start of their shot; rain bed if most shots are rainy."""
    events = [(starts[s["id"]] + 0.1, kind) for s in shots for kind in s.get("sfx", []) if kind in build.SFX]
    rainy = sum("rain" in s.get("sfx", []) for s in shots) / len(shots)
    return events, {"rain": 0.3 if rainy > 0.5 else 0.0, "drone": 0.12}


def build_animatic(episode_dir, *, voices: bool = True, voices_dir=None) -> dict:
    paths = core.episode_paths(episode_dir)
    episode = core.load_episode(episode_dir)
    rep = preflight.preflight(episode)
    if not rep.ok:
        raise core.StudioError("preflight failed, fix these first:\n  - " + "\n  - ".join(rep.errors))
    build, ov = _load_pipeline()
    out_dir = paths.episode_dir / "animatic"
    out_dir.mkdir(parents=True, exist_ok=True)
    k = 1
    while (out_dir / f"animatic_v{k}.mp4").exists():
        k += 1
    final = out_dir / f"animatic_v{k}.mp4"
    shots = episode["shots"]
    total = sum(s["duration"] for s in shots)

    with tempfile.TemporaryDirectory(prefix="animatic_") as tmp:
        work = Path(tmp)
        vo = synth_voices(episode, work, build, voices, voices_dir)
        concat, timings, overruns, starts, clock = [], [], [], {}, 0.0
        for i, s in enumerate(shots):
            starts[s["id"]] = clock
            lens = [vo[(s["id"], j)][1] for j in range(len(s.get("dialogue", [])))]
            for j, (ln, v) in enumerate(zip(s.get("dialogue", []), lens)):
                if ln["start"] + v > s["duration"] + 1e-6:
                    overruns.append({"shot": s["id"], "line": j, "needs_s": round(ln["start"] + v, 2), "shot_s": s["duration"],
                                     "text": ln["line"]})
            for n, (a, b, ln) in enumerate(segments(s, lens)):
                png = work / f"{s['id']}_{n}.png"
                card_png(png, ov, episode, s, i, clock, total, ln)
                concat.append(f"file '{png}'\nduration {b - a:.4f}")
            timings.append({"shot": s["id"], "start": round(clock, 3), "end": round(clock + s["duration"], 3)})
            clock += s["duration"]
        concat.append(f"file '{png}'")  # concat demuxer needs the last file repeated
        (work / "cards.txt").write_text("\n".join(concat) + "\n")
        silent = work / "silent.mp4"
        build.sh(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(work / "cards.txt"),
                  "-vf", f"fps={FPS},format=yuv420p", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", str(silent)])

        voice_wav = voice_track(shots, vo, starts, total, work, build)
        muxed = work / "muxed.mp4"
        build.sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(silent), "-i", str(voice_wav), "-map", "0:v", "-map", "1:a",
                  "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(muxed)])

        events, cfg = sound_plan(shots, starts, build)
        build.mix_sound(muxed, final, total, cfg, events)

    meta = {"version": k, "file": final.name, "date": date.today().isoformat(), "episode_sha256": approvals.episode_hash(episode_dir),
            "total_s": round(total, 2), "voices": (f"{voices_dir} (voice test files, Kokoro for any missing line)" if voices_dir else "kokoro (temporary)") if voices else "none (captions only)",
            "shots": timings, "overruns": overruns, "preflight_warnings": rep.warnings,
            "note": "Cards, not AI pictures. Temporary voices. Not approved until the owner records it."}
    (out_dir / "animatic.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return meta


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m studio.animatic", description=__doc__.splitlines()[0])
    ap.add_argument("episode", help="episodes/<series>/<ep> folder")
    ap.add_argument("--no-voice", action="store_true", help="captions and sound only, skip Kokoro")
    ap.add_argument("--voices-dir", help="folder of <e01_s01_0>.wav files from the voice test (see studio.voice_pack)")
    a = ap.parse_args(argv)
    try:
        meta = build_animatic(a.episode, voices=not a.no_voice, voices_dir=a.voices_dir)
    except core.StudioError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    print(f"wrote animatic/{meta['file']}  ({meta['total_s']} s, voices: {meta['voices']})")
    for o in meta["overruns"]:
        print(f"OVERRUN {o['shot']}: line needs {o['needs_s']}s but the shot is {o['shot_s']}s: \"{o['text']}\"")
    print("Not approved. After you have watched it: python -m studio.approvals approve "
          f"{a.episode} animatic --reviewer <your name>")
    return 0


if __name__ == "__main__":
    sys.exit(main())
