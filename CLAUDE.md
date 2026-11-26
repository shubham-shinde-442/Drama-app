# CLAUDE.md — micro-drama project

## Goal
Short-drama streaming web app: vertical 9:16 AI-generated episodes (1–2 min), a few free episodes, then a paywall (weekly pass or coins). The owner makes the videos; the app only hosts/plays them. Growth = organic TikTok/Reels/Shorts clips. **App: started 2026-11-14 at the owner's request, as a small local web app in `app/` (static, no backend, demo paywall only, no payment provider). Never add a paid service, hosting plan or payment provider without asking.**

## Phase 0 (current): prove we can make a 20–30 s demo episode for $0
Local pipeline (Python + FFmpeg), not a product. Learn cost/time/quality of each method.
Deliverables: `shots.json`, pipeline (`pipeline/`), Wan 2.2 Kaggle/Colab notebook (`notebooks/`), `TEST_REPORT.md`, `COSTS.md`, `LICENSES.md`, README.

## Rules
- Zero cash cost. Ask before adding any paid service/API/dependency.
- No real people's faces/voices, no copyrighted characters, never remove watermarks.
- Free-tier cloud clips may be non-commercial/watermarked: treat as "test only"; builds add a TEST ONLY label unless `--publishable`.
- Be honest: Claude cannot generate AI video. Manual steps are the owner's (make stills, run notebook, free web tools, judge quality).
- Verify versions/limits/licences from official docs; say when unverified.
- One repo, small files.

## Environment (checked 2026-11-12)
macOS 26.5 arm64 (M3, 8 GB), no NVIDIA GPU. Use `.venv` (Python 3.12 via Homebrew; system 3.14 is too new for torch/kokoro). FFmpeg 8.1.2 has **no drawtext/subtitles** → captions/labels are Pillow PNG overlays. `espeak-ng` installed via brew.

## Commands
```
.venv/bin/python pipeline/build.py                      # auto: clip > still > placeholder per shot, with voices
.venv/bin/python pipeline/build.py --mode placeholder --no-voice
# episodes for the app: caption-free picture + a .vtt file next to it (captions are a viewer preference in the app)
.venv/bin/python pipeline/build.py --shots episodes/e01/shots.json --assets episodes/e01/assets --captions none --out out/app_media/ep1_full.mp4
# sound: shots files may set "sound" (rain/room/drone levels) and per-shot "sfx" (beep, click, buzz, ring, static); all synthesized by FFmpeg, --sound off disables
.venv/bin/python pipeline/build.py --publishable        # drop TEST ONLY label (only if all terms verified)
.venv/bin/python pipeline/build.py --grade off           # no film grain/sharpen pass (default: film, grain 10, crf 23)
.venv/bin/python pipeline/build.py --lufs -16            # change target loudness (default -14 LUFS)
```
Prompts v2 (skin texture, framing that hides faces/mouths): shots.json; the old prompts are in shots_v1.json.
Assets: `assets/stills/<id>.png|jpg`, `assets/clips/<id>.mp4` (ids from shots.json: s01..s09).

## Status
- [x] Step 1 shots.json + placeholder pipeline
- [x] Step 2 Kokoro voices + captions
- [x] Step 3 still+motion (tested with synthetic images only)
- [x] Step 4 notebook: FLUX.1-schnell stills + Wan 2.2 clips (UNTESTED — no GPU here) + clip mode (tested with synthetic clip)
- [x] Step 5 TEST_REPORT.md filled in with the 2026-11-13 run (owner to review unreviewed rows)
- [x] Real run done: FLUX stills + Wan clips on a 24 GB NVIDIA GPU (scripts/gen_visuals.py), out/demo_ai.mp4 built
- [ ] Next: re-roll s07 and s09 (weak motion in v3); voice and lip-sync tests on the GPU (progress log at the end of GPU_SESSION_PLAN.md, TESTS_NEXT_GPU.md). v3 clips reviewed and `out/demo_v3.mp4` rebuilt 2026-11-26
- [ ] Still open: character consistency, licence verification
- [x] First GPU session cleaned up 2026-11-13. A SECOND session set up the same day is NOT cleaned up yet: ~/gen-work, ~/gen-cache (about 69 GB), ~/gen-venv on the GPU machine, and the Hugging Face token (owner to revoke).
