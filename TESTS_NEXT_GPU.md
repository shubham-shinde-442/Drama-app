# Tests for the next GPU session: expressive voice + lip-sync
Findings from reading each project's README/LICENSE pages on 2026-11-13 (via a fetch agent; quotes not re-verified against raw files). **Nothing below has been installed or run yet.** Weight licences were NOT read for the TTS models.

## Problem to solve
1. Voices are flat (Kokoro has no emotion control).
2. Mouths do not move (no lip-sync).

## Candidate expressive voices
| Model | Code licence | Emotion control (per README) | Hardware | Open points |
|---|---|---|---|---|
| CosyVoice (FunAudioLLM) | Apache-2.0 | "Instruct" models accept instructions such as emotions, speed, volume; zero-shot voice cloning | No VRAM figure; GPU Docker examples; Python 3.10 conda | Weights licence not read; README says "academic purposes only" |
| Chatterbox (Resemble AI) | MIT | `exaggeration` and `cfg_weight` numbers; reference audio; Turbo/Nano use tags like `[laugh]` | CUDA, also CPU/MPS in examples | **README says it is retired and unmaintained since Aug 2026**; every output carries an inaudible watermark (PerTh); weights licence not read |
| Dia (Nari Labs) | Apache-2.0 | `[S1]/[S2]` speaker tags, non-verbal tags like `(sighs)`, audio prompt with transcript | GPU only; about 4.4 GB VRAM (bf16) on an RTX 4090 | README says "research and educational use" and forbids identity misuse; weights licence not read; a Dia2 release exists (not read) |
| Sesame CSM | Apache-2.0 | No emotion parameter; only text/audio context | CUDA GPU | Requires gated Meta Llama-3.2-1B (Llama licence applies); "research and educational purposes" wording |

Order to test: CosyVoice and Dia first (explicit emotion controls), Chatterbox for comparison. Sesame CSM last (no emotion control, Llama dependency).
Test: the same two lines (s06 "In my brother's coat. The one you said was lost." and s07 "He was not supposed to be in that room.") with the delivery notes in `shots.json`, plus Kokoro as the baseline. **The owner listens and ranks them; Claude cannot hear audio.**
Voice rule: use only built-in or self-made voices, never a real person's voice (the brief forbids real voices; Dia and Sesame also forbid impersonation).

## Candidate lip-sync models
| Model | Code | Weights | Needs | Open points |
|---|---|---|---|---|
| MuseTalk 1.5 (Tencent Music) | MIT | MIT; README: "available for any purpose, even commercially" | 4 GB VRAM minimum (fp16); face region **256x256** | Third-party parts listed in its LICENSE: sd-vae-ft-mse MIT, Whisper MIT, face-parsing MIT, DWPose Apache-2.0, face-alignment BSD-3. Not stated: S3FD, resnet18, face-parse-bisent, SyncNet licences. Tested on Python 3.10 / CUDA 11.7 (old PyTorch) |
| LatentSync 1.6 (ByteDance) | Apache-2.0 | **OpenRAIL++** (HF metadata; terms text not read) | 18 GB VRAM for 1.6 (8 GB for 1.5); trained at 512x512 | No non-commercial wording found; third-party licences of its checkpoints not stated |

Risks common to both:
- **Python/CUDA fit.** n7 has only Python 3.14 and a Blackwell card (needs CUDA 12.8+ builds). These repos target Python 3.10 and older PyTorch. A separate Python (for example via `uv` into the home folder) may be needed. That is a new download; ask first.
- **Face quality.** Lip-sync models re-render the mouth/face area at 256 or 512 pixels, which may make skin look softer than now. Test on a close-up (s05 or s06) and compare.
- **Shots need a visible face.** The v2 prompts hide faces on purpose. Decision A (hide mouths, no lip-sync) vs B (show faces and lip-sync) is made from this test.

Order to test: MuseTalk first (lighter, permissive), LatentSync 1.6 second (higher resolution).

## Session plan (add to the GPU plan)
1. Setup as before (new `gen-` folders, token via `read -s`, `--no-cache-dir`).
2. Stills (3 variants) and clips as planned.
3. Voice test: 2 lines x 3-4 models + Kokoro baseline. Copy WAVs to the Mac for listening.
4. Lip-sync test: 1 clip (a close-up) with the Kokoro or winning voice, MuseTalk then LatentSync, in separate venvs.
5. Read the weights licence pages of whichever tools win, before using anything for money.
6. Clean up everything, revoke the token.

## What the free tweak already does
`shots.json` now has a `delivery` note and a `tts_speed` per line. Kokoro ignores the note and only uses the speed, so expect a small effect. Slower lines raised the demo from 29.2 s to 30.4 s (slightly above the 20-30 s target).
