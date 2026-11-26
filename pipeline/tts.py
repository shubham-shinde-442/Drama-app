"""Local CPU TTS with Kokoro-82M (Apache-2.0 weights). Cached by text+voice."""
import hashlib
import os
from pathlib import Path

_pipes = {}


def synth(text, voice, out_dir, speed=1.0):
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha1(f"{voice}|{speed}|{text}".encode()).hexdigest()[:12]
    wav = out_dir / f"{key}.wav"
    if wav.exists():
        return wav
    import numpy as np
    import soundfile as sf
    from kokoro import KPipeline
    lang = voice[0]  # 'a' American, 'b' British
    if lang not in _pipes:
        _pipes[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
    chunks = [np.asarray(a) for _, _, a in _pipes[lang](text, voice=voice, speed=speed)]
    sf.write(wav, np.concatenate(chunks), 24000)
    return wav
