# Micro-drama Phase 0 — video pipeline test

Builds a 1080x1920 MP4 from `shots.json`. Per shot it uses a clip, a still, or a placeholder card (auto-detected by filename).

## One-time setup (macOS)
```bash
brew install ffmpeg python@3.12 espeak-ng
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
```
First voiced build downloads Kokoro weights (~330 MB) and a small spaCy model, about 2 minutes. After that voices are cached in `out/audio/`.

## Build
```bash
.venv/bin/python pipeline/build.py --mode placeholder --no-voice --out out/test.mp4   # no AI, no TTS
.venv/bin/python pipeline/build.py                                                    # voices + whatever assets exist
```
Output: `out/demo.mp4`; per-shot timings in `out/build_log.json`.

## Adding real visuals (manual steps, by you)
1. **Stills:** make 9:16 images with any free tool you have rights to use, save as `assets/stills/s01.png` ... `s09.png`. Prompts are in `shots.json` (`image_prompt`). Keep the character `look` text identical across prompts.
2. **Best free route:** run `notebooks/wan22_i2v.ipynb` on Kaggle/Colab (free GPU). It makes stills with FLUX.1-schnell, then 3 s clips with Wan 2.2. The notebook's first cell lists the manual setup (HF token, upload `shots.json`). Download `stills.zip` into `assets/stills/` and `clips.zip` into `assets/clips/`. A clip beats a still for the same shot id. Free web tool clips can go in `assets/clips/` too.
3. Rebuild. Use `--mode still` or `--mode clip` to force one method for a comparison run.
4. Fill in `TEST_REPORT.md`.

## Notes
- A film pass (sharpen, grain, slight colour change) is on by default to mask the smooth AI skin; it helps a little and does not fix it. Turn off with `--grade off`. Grain makes files larger, so the default quality is `--crf 23` (about 14 MB for the demo).
- The label reads "AI-GENERATED · TEST ONLY" by default. Pass `--publishable` only after verifying every asset's terms (see `LICENSES.md`).
- Captions are Pillow overlays because this FFmpeg lacks `drawtext`/`subtitles`.
- Shot length stretches to fit the spoken line (+0.5 s), so total runtime can exceed the sum in `shots.json`.

## Generating visuals on a Linux box with an NVIDIA GPU (instead of Kaggle/Colab)
`scripts/gen_visuals.py` is the notebook as a script (stills with FLUX.1-schnell, clips with Wan 2.2). It is **untested**.
```bash
python3 -m venv ~/gen-venv && source ~/gen-venv/bin/activate
# 1. install torch with the command from pytorch.org for your CUDA version, then:
pip install -r scripts/requirements-gpu.txt
export HF_TOKEN=hf_...            # read token; FLUX terms must be accepted on huggingface.co first
python scripts/gen_visuals.py --stills-only --only s01,s02    # quick test, run inside tmux
python scripts/gen_visuals.py                                 # everything; resumable
```
Copy `gen_out/stills/*` to `assets/stills/` and `gen_out/clips/*` to `assets/clips/` on your Mac, then run `pipeline/build.py`.
