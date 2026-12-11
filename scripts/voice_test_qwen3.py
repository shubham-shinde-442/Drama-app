"""Qwen3-TTS voice test. Runs on the GPU box (nst-n7), NOT on the Mac. UNTESTED: written from the official
README (github.com/QwenLM/Qwen3-TTS, read 2026-12-08); the import path and the `sdpa` attention option are unverified.

  python voice_test_qwen3.py --pack voice_pack.json --mode both --limit 4      # smoke test
  python voice_test_qwen3.py --pack voice_pack.json --mode both                # all lines

Two ways to speak every line, so the owner can compare by ear:
  design  VoiceDesign model, voice description + emotion instruction on EVERY line (best emotion, voice may drift)
  clone   one reference clip per character (designed here, then reused via the Base model): same voice every
          line, but emotion may be flatter (whether Base honours emotion is unverified)
Output: voice_out/{design,clone,ref}/<id>.wav and voice_out/timing.json. Copy voice_out back to the Mac and run
  .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json <folder>
Designed voices only. Never use a real person's recording as a reference.
"""
import argparse
import json
import sys
import time
from pathlib import Path

VOICE_DESIGN = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"
BASE = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"


def select_lines(pack: dict, limit: int | None = None, ids: list[str] | None = None) -> list[dict]:
    """All lines, or the given ids, or `limit` lines taken round-robin across speakers (smoke test)."""
    lines = pack["lines"]
    if ids:
        wanted = set(ids)
        missing = wanted - {ln["id"] for ln in lines}
        if missing:
            raise SystemExit(f"unknown line id(s): {', '.join(sorted(missing))}")
        return [ln for ln in lines if ln["id"] in wanted]
    if not limit:
        return list(lines)
    by_speaker = {}
    for ln in lines:
        by_speaker.setdefault(ln["speaker"], []).append(ln)
    picked, i = [], 0
    while len(picked) < min(limit, len(lines)):
        for rows in by_speaker.values():
            if i < len(rows) and len(picked) < limit:
                picked.append(rows[i])
        i += 1
    return picked


def instruct_for(pack: dict, line: dict) -> str:
    """Voice description plus an emotion sentence, e.g. 'Female, early 30s... Speak in a cold fury tone.'"""
    design = pack["characters"][line["speaker"]]["design"].strip()
    emo = line.get("emotion", "").strip()
    return f"{design} Speak in a {emo} tone." if emo else design


def reference_line(pack: dict, speaker: str) -> dict:
    """The line used to design each character's reference clip: their first line that is not a phone recording."""
    rows = [ln for ln in pack["lines"] if ln["speaker"] == speaker]
    return next((ln for ln in rows if ln.get("post") != "phone"), rows[0])


def load_model(model_id: str, attn: str, device: str = "cuda:0"):
    import torch
    try:
        from qwen_tts import Qwen3TTSModel
    except ImportError as e:
        raise SystemExit(f"cannot import qwen_tts ({e}). Check the README for the import path: pip show qwen-tts")
    kw = {"device_map": device, "dtype": torch.bfloat16 if device.startswith("cuda") else torch.float32}
    if attn != "default" and device.startswith("cuda"):
        kw["attn_implementation"] = attn
    try:
        return Qwen3TTSModel.from_pretrained(model_id, **kw)
    except Exception as e:  # unverified option: retry once with the library default
        if attn == "default":
            raise
        print(f"load with attn_implementation={attn} failed ({e!r}); retrying with the default", file=sys.stderr)
        kw.pop("attn_implementation")
        return Qwen3TTSModel.from_pretrained(model_id, **kw)


# Reference clips made before the sidecar files existed (2026-12-09): the words each one speaks (see series/room-12/voices/README.md)
LEGACY_REF_TEXT = {"mara": "You swore it was an accident. Then why keep this?", "ellis": "Where did you find that?",
                   "jonah": "Hello, Mara.", "warden": "Hello, Ellis. Is she there?"}


def clone_line(base, ln: dict, prompt):
    """Speak one line; cap the length so a bad take stops after a few seconds instead of running for minutes.
    The cap is about 12.5 codec tokens per second of (budget x 2 + 3 s). If this qwen-tts version rejects the
    argument, fall back to an uncapped call and the run still works."""
    cap_s = max(ln.get("max_spoken_s", 3.0), 1.0) * 2 + 3
    try:
        return base.generate_voice_clone(text=ln["text"], language="English", voice_clone_prompt=prompt, max_new_tokens=int(cap_s * 12.5))
    except TypeError:
        return base.generate_voice_clone(text=ln["text"], language="English", voice_clone_prompt=prompt)


def is_fresh(wav, text) -> bool:
    """A take is reused only when the text it was spoken from is unchanged (a rewritten line keeps its id)."""
    side = wav.with_suffix(".txt")
    return wav.exists() and side.exists() and side.read_text(encoding="utf-8") == text


def save(path: Path, wavs, sr) -> float:
    import numpy as np
    import soundfile as sf
    path.parent.mkdir(parents=True, exist_ok=True)
    audio = np.asarray(wavs[0], dtype="float32").squeeze()
    sf.write(path, audio, sr)
    return len(audio) / sr


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--pack", default="voice_pack.json")
    ap.add_argument("--mode", choices=["design", "clone", "both"], default="both")
    ap.add_argument("--limit", type=int, help="smoke test: only this many lines, spread across speakers")
    ap.add_argument("--lines", help="comma-separated line ids")
    ap.add_argument("--speakers", help="comma-separated character ids: only their lines (e.g. mara)")
    ap.add_argument("--out", default="voice_out")
    ap.add_argument("--attn", default="sdpa", help="'sdpa', 'flash_attention_2' (needs flash-attn) or 'default'")
    ap.add_argument("--force", action="store_true", help="regenerate files that already exist")
    ap.add_argument("--device", default="cuda:0", help="'cuda:0' (default) or 'cpu' when the shared GPU is busy (slow, untested)")
    a = ap.parse_args()

    import torch
    pack = json.loads(Path(a.pack).read_text())
    lines = select_lines(pack, a.limit, a.lines.split(",") if a.lines else None)
    if a.speakers:
        lines = [ln for ln in lines if ln["speaker"] in a.speakers.split(",")]
    out = Path(a.out)
    budget = {ln["id"]: ln["max_spoken_s"] for ln in pack["lines"]}
    timing, failures = [], []
    print(f"{len(lines)} line(s), mode {a.mode}, device {a.device}" + (f" ({torch.cuda.get_device_name(0)})" if a.device.startswith("cuda") else ""))

    design = load_model(VOICE_DESIGN, a.attn, a.device)
    refs = {}
    for spk in sorted({ln["speaker"] for ln in lines}):  # reference clip per speaker (also the 'ref' listening sample)
        rl = reference_line(pack, spk)
        wav = out / "ref" / f"{spk}.wav"
        side = wav.with_suffix(".txt")                       # the words the clip really speaks: the clone needs exactly these
        if a.force or not wav.exists():
            wavs, sr = design.generate_voice_design(text=rl["text"], language="English", instruct=instruct_for(pack, rl))
            save(wav, wavs, sr)
            side.write_text(rl["text"], encoding="utf-8")
        ref_text = side.read_text(encoding="utf-8") if side.exists() else LEGACY_REF_TEXT.get(spk, rl["text"])
        refs[spk] = (wav, ref_text)
        print(f"ref {spk}: {ref_text!r}")

    if a.mode in ("design", "both"):
        for ln in lines:
            f = out / "design" / f"{ln['id']}.wav"
            if is_fresh(f, ln["text"]) and not a.force:
                continue
            t0 = time.time()
            try:
                wavs, sr = design.generate_voice_design(text=ln["text"], language="English", instruct=instruct_for(pack, ln))
                sec = save(f, wavs, sr)
                f.with_suffix(".txt").write_text(ln["text"], encoding="utf-8")
            except Exception as e:
                failures.append({"id": ln["id"], "mode": "design", "error": repr(e)})
                print(f"FAILED design {ln['id']}: {e!r}", file=sys.stderr)
                continue
            timing.append({"id": ln["id"], "mode": "design", "gen_s": round(time.time() - t0, 2), "spoken_s": round(sec, 2)})
            print(f"design {ln['id']:<14} {sec:4.1f}s (budget {budget[ln['id']]}s){'  OVERRUN' if sec > budget[ln['id']] else ''}")

    if a.mode in ("clone", "both"):
        del design
        if a.device.startswith("cuda"):
            torch.cuda.empty_cache()
        base = load_model(BASE, a.attn, a.device)
        prompts = {spk: base.create_voice_clone_prompt(ref_audio=str(wav), ref_text=txt, x_vector_only_mode=False)
                   for spk, (wav, txt) in refs.items()}
        for ln in lines:
            f = out / "clone" / f"{ln['id']}.wav"
            key = f"{ln['text']}\n@ref: {refs[ln['speaker']][1]}"            # a take is stale if its line or its reference words changed
            if is_fresh(f, key) and not a.force:
                continue
            t0 = time.time()
            try:
                wavs, sr = clone_line(base, ln, prompts[ln["speaker"]])
                sec = save(f, wavs, sr)
                f.with_suffix(".txt").write_text(key, encoding="utf-8")
            except Exception as e:
                failures.append({"id": ln["id"], "mode": "clone", "error": repr(e)})
                print(f"FAILED clone {ln['id']}: {e!r}", file=sys.stderr)
                continue
            timing.append({"id": ln["id"], "mode": "clone", "gen_s": round(time.time() - t0, 2), "spoken_s": round(sec, 2)})
            print(f"clone  {ln['id']:<14} {sec:4.1f}s (budget {budget[ln['id']]}s){'  OVERRUN' if sec > budget[ln['id']] else ''}")

    peak = round(torch.cuda.max_memory_allocated() / 2**30, 2) if a.device.startswith("cuda") else None
    (out / "timing.json").write_text(json.dumps({"peak_vram_gib": peak, "timing": timing, "failures": failures}, indent=2))
    print(f"done: {len(timing)} generated, {len(failures)} failed, peak VRAM {peak} GiB (None on CPU). Copy {out}/ back to the Mac.")


if __name__ == "__main__":
    main()
