"""shots.json -> 1080x1920 MP4.  Per shot: clip > still > placeholder (auto), or force with --mode."""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import overlays  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FPS, W, H, FADE = 30, 1080, 1920, 0.2
ASSETS = ROOT / "assets"  # overridden by --assets
AUDIO_FX = {  # ffmpeg audio filters applied to a shot's voice before it is mixed
    "phone": "highpass=f=450,lowpass=f=3000,acompressor=threshold=-20dB:ratio=6,volume=1.4",
    "echo": "aecho=0.8:0.75:140|320|520:0.55|0.35|0.2,lowpass=f=5000",
    "whisper": "lowpass=f=6000,volume=0.8",
}
MAX_SLOW = 1.3  # longest slow-down applied to a clip that is shorter than its shot


def sh(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FAILED: {' '.join(map(str, cmd))}\n{r.stderr[-2000:]}")
    return r.stdout


def probe_duration(p):
    return float(sh(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                     "-of", "csv=p=0", str(p)]).strip())


def measure_loudness(path, lufs):
    """First loudnorm pass: returns the measured values as strings."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af",
                        f"loudnorm=I={lufs}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True)
    txt = r.stderr
    return json.loads(txt[txt.rindex("{"):txt.rindex("}") + 1])


SFX = {  # synthesized with FFmpeg lavfi: (source filter graph, length in seconds); no third-party samples
    "buzz":   ("aevalsrc='sin(2*PI*170*t)*lt(mod(t,0.35),0.2)*0.5':d=1.1:s=48000", 1.1),
    "ring":   ("aevalsrc='(sin(2*PI*440*t)+sin(2*PI*480*t))*0.25*lt(mod(t,3),1.2)':d=2.4:s=48000", 2.4),
    "beep":   ("sine=f=1000:d=0.08:sample_rate=48000,volume=0.4", 0.08),
    "click":  ("anoisesrc=d=0.03:c=white:a=0.6:r=48000,highpass=f=1500,afade=t=out:d=0.03", 0.03),
    "static": ("anoisesrc=d=0.5:c=white:a=0.25:r=48000,lowpass=f=5000,afade=t=out:st=0.1:d=0.4", 0.5),
}


def mix_sound(src, dst, total, cfg, events):
    """Mix a synthesized bed (rain, room tone, low drone) ducked under the voice, plus timed sound effects."""
    rain, room, drone = cfg.get("rain", 0.0), cfg.get("room", 0.0), cfg.get("drone", 0.0)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
           "-f", "lavfi", "-i", f"anoisesrc=c=pink:a=0.5:d={total:.3f}:r=48000",
           "-f", "lavfi", "-i", f"anoisesrc=c=brown:a=0.5:d={total:.3f}:r=48000",
           "-f", "lavfi", "-i", f"sine=f=55:d={total:.3f}:sample_rate=48000"]
    for _, kind in events:
        cmd += ["-f", "lavfi", "-i", SFX[kind][0]]
    g = [f"[1]highpass=f=900,lowpass=f=7000,volume={rain}[r]",
         f"[2]lowpass=f=180,volume={room}[m]",
         f"[3]tremolo=f=0.15:d=0.6,volume={drone}[d]",
         "[r][m][d]amix=inputs=3:normalize=0,aformat=channel_layouts=stereo[bed0]",
         "[0:a]asplit=2[voice][sc]",
         "[bed0][sc]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=500[bed]"]
    mixin = ["[voice]", "[bed]"]
    for k, (at, _) in enumerate(events):
        ms = int(at * 1000)
        g.append(f"[{4 + k}]adelay={ms}|{ms},aformat=channel_layouts=stereo[e{k}]")
        mixin.append(f"[e{k}]")
    g.append(f"{''.join(mixin)}amix=inputs={len(mixin)}:duration=first:normalize=0[a]")
    cmd += ["-filter_complex", ";".join(g), "-map", "0:v", "-map", "[a]", "-c:v", "copy",
            "-c:a", "aac", "-b:a", "192k", str(dst)]
    sh(cmd)


def find(folder, shot_id, exts):
    for e in exts:
        p = ASSETS / folder / f"{shot_id}{e}"
        if p.exists():
            return p
    return None


def motion_expr(i, n):
    """Cycle zoom-in / zoom-out / pan-right / pan-left per shot index."""
    kind = i % 4
    if kind == 0:
        return f"z='1+0.15*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'"
    if kind == 1:
        return f"z='1.15-0.15*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'"
    if kind == 2:
        return f"z='1.12':x='(iw-iw/zoom)*on/{n}':y='ih/2-ih/zoom/2'"
    return f"z='1.12':x='(iw-iw/zoom)*(1-on/{n})':y='ih/2-ih/zoom/2'"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default=str(ROOT / "shots.json"))
    ap.add_argument("--out", default=str(ROOT / "out" / "demo.mp4"))
    ap.add_argument("--mode", choices=["auto", "placeholder", "still", "clip"], default="auto")
    ap.add_argument("--no-voice", action="store_true", help="skip TTS (silent video)")
    ap.add_argument("--publishable", action="store_true",
                    help="omit the TEST ONLY label (only if every asset's terms are verified)")
    ap.add_argument("--lufs", type=float, default=-14.0, help="target integrated loudness")
    ap.add_argument("--grade", choices=["film", "off"], default="film", help="film grain/sharpen/colour pass")
    ap.add_argument("--grain", type=int, default=10, help="grain strength for --grade film (0-30)")
    ap.add_argument("--crf", type=int, default=23,
                    help="x264 quality (lower = bigger/better). Grain does not compress: grain 14 at crf 20 made a 182 MB file; "
                         "crf 26+ smooths the grain away; 10/23 gives ~14 MB")
    ap.add_argument("--captions", choices=["burn", "none"], default="burn",
                    help="burn captions into the picture, or leave them off (a .vtt file is always written next to the video)")
    ap.add_argument("--sound", choices=["auto", "off"], default="auto",
                    help="auto = add the synthesized rain/room/drone bed and sound effects the shots file asks for")
    ap.add_argument("--assets", default="assets", help="folder holding stills/ and clips/ (per episode)")
    a = ap.parse_args()
    global ASSETS
    ASSETS = Path(a.assets) if Path(a.assets).is_absolute() else ROOT / a.assets

    spec = json.loads(Path(a.shots).read_text())
    work = ROOT / "out" / "work"
    work.mkdir(parents=True, exist_ok=True)
    label = "AI-GENERATED" + ("" if a.publishable else " · TEST ONLY")
    overlays.label_png(work / "label.png", label)

    segs, log, cues, clock, events = [], [], [], 0.0, []
    for i, s in enumerate(spec["shots"]):
        t0 = time.time()
        sid = s["id"]
        # --- which visual source
        clip = find("clips", sid, [".mp4", ".mov", ".webm"])
        still = find("stills", sid, [".png", ".jpg", ".jpeg", ".webp"])
        mode = a.mode
        if mode == "auto":
            mode = "clip" if clip else "still" if still else "placeholder"
        if mode == "clip" and not clip:
            sys.exit(f"{sid}: no clip in assets/clips/")
        if mode == "still" and not still:
            sys.exit(f"{sid}: no still in assets/stills/")

        # --- voice (sets the minimum duration)
        dur, wav = float(s["duration"]), None
        if s.get("dialogue") and not a.no_voice:
            from tts import synth
            voice = spec["characters"][s["speaker"]]["voice"]
            wav = synth(s["dialogue"], voice, ROOT / "out" / "audio", speed=float(s.get("tts_speed", 1.0)))
            dur = max(dur, probe_duration(wav) + 0.5)
        n = round(dur * FPS)

        # --- overlays
        cap = work / f"{sid}_cap.png"
        if s.get("caption") and a.captions == "burn":
            overlays.caption_png(cap, s["caption"])
        else:
            overlays.empty_png(cap)  # transparent layer: captions are not burned in

        cmd = ["ffmpeg", "-y", "-loglevel", "error"]
        if mode == "clip":
            cmd += ["-i", str(clip)]
            # Avoid a frozen last frame: if the shot is longer than the clip, slow the clip down
            # (at most MAX_SLOW x); only the remainder, if any, holds the last frame.
            cdur = probe_duration(clip)
            slow = min(max(dur / cdur, 1.0), MAX_SLOW)
            base = (f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
                    f"setpts=PTS*{slow:.4f},fps={FPS},"
                    f"tpad=stop_mode=clone:stop_duration={dur},trim=duration={dur},"
                    f"setpts=PTS-STARTPTS,setsar=1[bg]")
        else:
            img = still
            if mode == "placeholder":
                img = work / f"{sid}_card.png"
                overlays.placeholder_card(img, i, sid, s["description"], dur)
            cmd += ["-i", str(img)]
            base = (f"[0:v]scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,"
                    f"zoompan={motion_expr(i, n)}:d={n}:s={W}x{H}:fps={FPS},setsar=1[bg]")
        cmd += ["-i", str(cap), "-i", str(work / "label.png")]
        if wav:
            cmd += ["-i", str(wav)]
            fx = AUDIO_FX.get(s.get("audio_fx", ""), "")
            audio = f"[3:a]{fx + ',' if fx else ''}adelay=300:all=1,apad,aresample=48000[a]"
        else:
            cmd += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
            audio = "[3:a]anull[a]"
        # Film look applied to the picture only (before captions/label): slight sharpen, per-frame
        # grain, a little more contrast and less saturation. Hides some "plastic" AI skin; does not fix it.
        grade = "null" if a.grade == "off" else (
            f"unsharp=5:5:0.8:5:5:0.0,noise=alls={a.grain}:allf=t+u,eq=contrast=1.06:saturation=0.92")
        fc = (f"{base};[bg]{grade}[g];[g][1:v]overlay=0:0[c];[c][2:v]overlay=0:0,"
              f"fade=t=in:st=0:d={FADE},fade=t=out:st={dur - FADE}:d={FADE},format=yuv420p[v];{audio}")
        seg = work / f"{sid}.mp4"
        cmd += ["-filter_complex", fc, "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}",
                "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf),
                "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "160k", str(seg)]
        sh(cmd)
        segs.append(seg)
        if s.get("caption"):
            cues.append((clock, clock + dur, s["caption"]))
        for ev in ([s["sfx"]] if isinstance(s.get("sfx"), str) else s.get("sfx", [])):
            kind, off = (ev, 0.2) if isinstance(ev, str) else (ev["type"], ev.get("at", 0.2))
            events.append((clock + off, kind))
        clock += dur
        log.append({"id": sid, "mode": mode, "duration_s": round(dur, 2),
                    "voice": bool(wav), "render_s": round(time.time() - t0, 1)})
        print(f"{sid}: {mode:11s} {dur:4.1f}s  ({log[-1]['render_s']}s)")

    lst = work / "concat.txt"
    lst.write_text("".join(f"file '{p}'\n" for p in segs))
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    joined = work / "joined.mp4"
    sh(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
        "-c", "copy", str(joined)])
    if a.sound != "off" and (spec.get("sound") or events):
        mixed = work / "mixed.mp4"
        mix_sound(joined, mixed, clock, spec.get("sound", {}), events)
        joined = mixed
    # Two-pass loudness normalisation (EBU R128) so the audio is not too quiet for social platforms.
    m = measure_loudness(joined, a.lufs)
    af = (f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
          f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
          f":offset={m['target_offset']}:linear=true,aresample=48000,"
          "alimiter=limit=0.80:attack=5:release=60:level=0")  # hard ceiling ~ -1.9 dBFS so lossy re-encodes cannot clip
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(joined), "-c:v", "copy", "-af", af,
        "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)])
    def ts(x):
        h, r = divmod(x, 3600); m, sec = divmod(r, 60)
        return f"{int(h):02d}:{int(m):02d}:{sec:06.3f}"
    vtt = "WEBVTT\n\n" + "".join(f"{i}\n{ts(a0)} --> {ts(a1)}\n{txt}\n\n" for i, (a0, a1, txt) in enumerate(cues, 1))
    out.with_suffix(".vtt").write_text(vtt)
    (ROOT / "out" / "build_log.json").write_text(json.dumps(log, indent=2))
    print(f"\nDONE {out}  total {probe_duration(out):.1f}s")


if __name__ == "__main__":
    main()
