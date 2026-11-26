"""Stage 5 voice test inputs: export the two test lines and make the Kokoro baseline on the Mac.

  .venv/bin/python scripts/voice_test_lines.py            # writes out/voice_test/lines.json + baseline wavs

Copy out/voice_test/lines.json to the GPU machine; every candidate model reads the same text and
delivery note. Candidate WAVs go next to the baseline as <model>_<id>.wav for listening.
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from tts import synth  # noqa: E402

IDS = ("s06", "s07")
OUT = ROOT / "out" / "voice_test"


def main():
    data = json.loads((ROOT / "shots.json").read_text())
    voices = {n: c["voice"] for n, c in data["characters"].items()}
    lines = []
    for s in data["shots"]:
        if s["id"] in IDS:
            lines.append({"id": s["id"], "speaker": s["speaker"], "text": s["dialogue"],
                          "delivery": s["delivery"], "kokoro_voice": voices[s["speaker"]],
                          "tts_speed": s["tts_speed"]})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "lines.json").write_text(json.dumps(lines, indent=2))
    for ln in lines:
        wav = synth(ln["text"], ln["kokoro_voice"], OUT / "cache", ln["tts_speed"])
        shutil.copy(wav, OUT / f"kokoro_{ln['id']}.wav")
        print(f"kokoro_{ln['id']}.wav  {ln['speaker']}: {ln['text']}")


if __name__ == "__main__":
    main()
