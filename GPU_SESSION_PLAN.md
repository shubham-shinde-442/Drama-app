# GPU session plan (shared Linux GPU machine, 24 GB)
Nothing here has been started. Every command is explained before you run it; everything goes into new `gen-` folders; nothing existing is modified. Files copied to the GPU machine: only `scripts/gen_visuals.py`, `scripts/requirements-gpu.txt`, `shots.json` (no docs, no repo name).

## Before you start (you)
- Ask the machine's admins if you may use the GPU for about 3-4 hours; run `nvidia-smi` and check the card is idle.
- Create a NEW Hugging Face Read token (revoke the old one). FLUX access stays on your account.
- Free disk: about 80-100 GB (FLUX 34 GB, Wan 30 GB, plus voice/lip-sync models).
- Optional but useful: read the FLUX terms you accepted and the Wan weights' licence page, save copies.

## Stage 1: setup (about 20 min)
`mkdir ~/gen-work ~/gen-cache`; `python3 -m venv ~/gen-venv`; `chmod 700` on the three folders; activate; install PyTorch for CUDA 13; `pip install --no-cache-dir -r requirements-gpu.txt`; copy the 3 files from the Mac with `scp -J <jump> ...`; set `HF_HOME=~/gen-cache` and the token with `read -s`.

## Stage 2: stills, 3 variants per shot (about 5 min GPU + 34 GB download)
`python gen_visuals.py --stills-only --variants 3` -> copy to Mac -> contact sheet -> pick one per shot (Claude suggests, owner decides) -> copy the picks back as `s01.png`..`s09.png`.

## Stage 3: one high-resolution clip test (about 10 min + 30 GB download)
`python gen_visuals.py --clips-only --only s05 --wan-size 704x1280 --clip-suffix _hr`. Keep 704x1280 only if it is clearly sharper and under about 8 min per clip without out-of-memory.

## Stage 4: all clips in the background (about 30 min at 576x1024)
`nohup python gen_visuals.py ... > run.log 2>&1 &`, check with `tail`, copy `gen_out/clips` and `gen_out/timing.json` back.

## Stage 5: voice test (about 30-45 min) - NEW
Models in order: CosyVoice, Dia, Chatterbox, (Sesame CSM last). Same two lines (s06, s07) with the `delivery` notes, plus the Kokoro baseline already on the Mac. Copy the WAVs back; the owner listens and ranks.
Before each model: read its weights licence page; one separate venv per model so dependencies do not clash. Exact commands are written at that time after reading each project's example code (not read yet).
Never use or clone a real person's voice.

## Stage 6: lip-sync test (about 45-60 min) - NEW
MuseTalk first, LatentSync 1.6 second, on ONE close-up clip (s05 or s06) with the winning voice (or Kokoro). Separate venvs. Compare face sharpness and skin against the clip without lip-sync.
**Python risk:** these repos target Python 3.10 and older PyTorch; the machine has Python 3.14 and a Blackwell GPU. If they do not run, a second Python would be needed (for example installed into the home folder with `uv`). That is a new download: ask the owner before doing it.
Decision at the end: A = hide mouths (no lip-sync) or B = show faces + lip-sync.

## Stage 7: rebuild and re-test on the Mac
`pipeline/build.py` with chosen stills/clips/voices; re-run the QA checks (format, loudness, frozen/black frames, frame review); update `TEST_REPORT.md`.

## Stage 8: cleanup (same as last time)
`deactivate; unset HF_TOKEN HF_HOME`; check no python process of yours is running; `du -sh` the three folders; `chmod -R u+w ~/gen-cache`; `rm -r ~/gen-work ~/gen-cache ~/gen-venv` (+ any extra venv folders we created, listed by name); `find ~ -newermt "<session start>"` for leftovers; remove only our leftovers; revoke the Hugging Face token.

## Time and space estimate (guesses, not measured)
About 3.5-4.5 hours in total with the new tests; 90-110 GB peak disk. The voice and lip-sync stages are the most uncertain.

## What this session can and cannot answer
Can: whether v2 prompts and higher resolution look better; which voice sounds best; whether lip-sync is usable and what it does to skin.
Cannot: lip-sync or voice licences beyond what we read (weights pages still to read), platform rules, whether viewers will watch.

---
## Progress log (2026-11-13) - testing paused by the owner

Done:
- Stage 1 setup on the GPU machine (folders `~/gen-work`, `~/gen-cache`, `~/gen-venv`; PyTorch 2.14.1+cu130 on Python 3.14 works).
- Stage 2: 27 stills (3 variants per shot, v2 prompts) generated and copied to `assets/stills_v2/`. Suggested picks (owner agreed) are in `assets/stills_v2_picks/s01.png`..`s09.png` and were also copied to the GPU machine as `gen_out/stills/sNN.png`.
- Stage 3: one 704x1280 clip (`assets/clips/s05_hr.mp4`). It fits on 24 GB only with VAE tiling (now in `scripts/gen_visuals.py`) and `PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True`. Sampling about 9 s/step, about 4.5 min per clip. Look: better skin and detail, but **almost no visible motion**.

Not done: stage 4 (all clips), stage 5 (voice test), stage 6 (lip-sync test), stage 7 (rebuild), stage 8 (cleanup of the GPU machine).

Next when resuming:
1. Rewrite the motion prompts in `shots.json` so movement is explicit and visible (s05 stayed static; s02 and s08 were weak before).
2. Copy the new `shots.json` and `scripts/gen_visuals.py` to the GPU machine.
3. Run all clips at 704x1280 in the background with `PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True nohup python gen_visuals.py --clips-only --wan-size 704x1280 --clip-suffix "" ...` (about 45-60 min).

Lessons from this session:
- Always run long jobs with `nohup ... > log 2>&1 &`; the SSH connection to the cluster drops often. After reconnecting, re-activate the venv and re-export `HF_HOME` and the token before running anything.
- Downloads can stall for minutes; restart the same command and it resumes. Check progress with the size of `*.incomplete` files in `~/gen-cache`, not `du -sh` (it rounds to GB).
- The GPU machine's cache is about 69 GB (FLUX ~36 GB, Wan ~33 GB, plus ~5 GB of stale partial files). If it is deleted, re-downloading took over an hour this time.
- `pip install` everything with `--no-cache-dir`.

## Progress log update (2026-11-26)
- Stage 4 was already run on 2026-11-14/16: `assets/clips_v3/` has s01-s09 (plus alternate `s01_b`) at 704x1280, 73 frames, with the rewritten motion prompts (`shots.json` is v3). The earlier "next when resuming" steps 1-3 above are done.
- Reviewed in `TEST_REPORT.md` ("v3 clips"). Most clips moved more. **s07 and s09 are weaker; re-roll them** (`--only s07,s09 --seed <new>`) in the next session.
- Stage 7 done for the v3 clips: `out/demo_v3.mp4` rebuilt and QA'd on the Mac.
- Stage 5 inputs are ready: `scripts/voice_test_lines.py` writes `out/voice_test/lines.json` (s06, s07 text, delivery notes) and the Kokoro baseline WAVs. The per-model commands are still not written: they must come from each project's own example code and weights licence, which have not been read.
- Still open: stage 5 (voice) and stage 6 (lip-sync) on the GPU machine, and stage 8 cleanup plus token revoke.
