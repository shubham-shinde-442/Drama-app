# TEST_REPORT.md — Phase 0 generation methods
Run date: 2026-11-13. Demo: `shots.json` ("The Key"), 9 shots, output `out/demo_ai.mp4` (29.1 s, 1080x1920).
Scores: consistency 1 (different person/outfit) to 5 (identical). Cost in $.
**Honesty notes:** "Claude" scores below are visual estimates from contact sheets/frames, not a substitute for the owner's judgment. Anything marked "not reviewed" has not been looked at. Voices were not listened to by Claude.

## Environment used
| Item | Value |
|---|---|
| Local machine (assembly, TTS) | MacBook, Apple M3, 8 GB RAM, FFmpeg 8.1.2, Python 3.12 venv |
| GPU machine (stills + clips) | Shared Linux server, NVIDIA RTX PRO 4000 Blackwell, 24 GB VRAM, 59 GB RAM, Python 3.14.4, torch 2.14.1+cu130 |
| Stills model | FLUX.1-schnell, 4-bit (nf4, bitsandbytes), 768x1344, 4 steps, seed 42 |
| Clip model | Wan2.2-TI2V-5B-Diffusers, bf16 + CPU offload, 576x1024, 73 frames (3 s @ 24 fps), 30 steps, seed 42 |
| Voices | Kokoro-82M on CPU (af_heart = Mara, am_michael = Ellis) |

## Setup problems met (useful for the next run)
| Problem | Cause | Fix |
|---|---|---|
| FLUX out of memory (T4 16 GB, Colab) | bf16 transformer ~24 GB | 4-bit quantisation |
| FLUX out of memory (24 GB card) with 8-bit | 8-bit weights did not offload cleanly (22.6 GB in use) | `--flux-quant 4bit` (now the default) |
| `bitsandbytes` / `ftfy` not found in Colab | Packages installed after Python had already started | Restart session or patch import |
| `shots.json` not found on Kaggle dataset | Dataset path nested 3 levels | Recursive glob |
| Kaggle GPU/Internet greyed out | Phone verification needed (from memory, unverified) | Verify phone, or use Colab / own GPU |

## Measured timings
| Method | Tool | Time per shot | Cost $ | Notes |
|---|---|---|---|---|
| Placeholder card | Pillow + FFmpeg | 0.6–0.9 s | 0 | Pipeline test only |
| Voice | Kokoro-82M, CPU (M3) | ~1 s per line once loaded; first run ~106 s incl. downloads | 0 | Not listened to by Claude |
| Still | FLUX.1-schnell 4-bit | 6.9–7.8 s (s01 7.8, s02 7.2, s03 7.8, s04 7.3, s05 6.9, s06 7.1, s07 7.0, s08 6.9, s09 6.9) | 0 | One-off model download ~34 GB |
| Clip | Wan 2.2 TI2V-5B | s01 213.4 s, s07 203.8 s, s09 203.7 s; others ~3–4 min each (from file timestamps, exact values not copied) | 0 | One-off model download ~29–31 GB (5 min). Whole 9-clip batch ~30 min |
| Assembly | FFmpeg, M3 | ~1–1.6 s per shot, ~15 s total | 0 | Clips upscaled 576x1024 → 1080x1920 |

## Per-shot log
Takes = number of generations used. Everything was generated once (seed 42), so takes = 1 for all.

| Shot | Method | Tool | Time taken | Takes | Usable? | Cost $ | Consistency (1–5) | Test-only? | Notes |
|---|---|---|---|---|---|---|---|---|---|
| s01 | still | FLUX schnell 4-bit | 7.8 s | 1 | Y (Claude) | 0 | 3 | Yes (default) | Mara close-up, key in hand: strong |
| s01 | clip | Wan 2.2 | 213.4 s | 1 | Y (frames checked) | 0 | 4 | Yes | Smooth push-in, face stable within clip |
| s02 | still | FLUX schnell 4-bit | 7.2 s | 1 | Y (Claude) | 0 | 3 | Yes | Ellis wide shot |
| s02 | clip | Wan 2.2 | ~3–4 min | 1 | Not reviewed | 0 | | Yes | |
| s03 | still | FLUX schnell 4-bit | 7.8 s | 1 | Y, but Mara's face/hair differ from s01 | 0 | 2 | Yes | Wide shot: lighter hair, different face |
| s03 | clip | Wan 2.2 | ~3–4 min | 1 | Y (frames checked) | 0 | 2 | Yes | Walks toward camera; identity differs from s01 |
| s04 | still | FLUX schnell 4-bit | 7.3 s | 1 | Y (Claude) | 0 | n/a | Yes | Key tag "Room 12" legible; hand only |
| s04 | clip | Wan 2.2 | ~3–4 min | 1 | Not reviewed | 0 | n/a | Yes | |
| s05 | still | FLUX schnell 4-bit | 6.9 s | 1 | Y (Claude) | 0 | 3 | Yes | Ellis close-up, beard differs from s02 |
| s05 | clip | Wan 2.2 | ~3–4 min | 1 | Y (frames checked) | 0 | 3 | Yes | Leans toward camera, expressive |
| s06 | still | FLUX schnell 4-bit | 7.1 s | 1 | Y (Claude) | 0 | 4 | Yes | Close to s01 Mara |
| s06 | clip | Wan 2.2 | ~3–4 min | 1 | Not reviewed | 0 | | Yes | |
| s07 | still | FLUX schnell 4-bit | 7.0 s | 1 | Y (Claude) | 0 | 3 | Yes | Ellis head down |
| s07 | clip | Wan 2.2 | 203.8 s | 1 | Not reviewed | 0 | | Yes | |
| s08 | still | FLUX schnell 4-bit | 6.9 s | 1 | Y (Claude) | 0 | 3 | Yes | Phone with red record dot as prompted; face mostly hidden |
| s08 | clip | Wan 2.2 | ~3–4 min | 1 | Y (frames checked) | 0 | 3 | Yes | Phone stays sharp |
| s09 | still | FLUX schnell 4-bit | 6.9 s | 1 | Y (Claude) | 0 | n/a | Yes | Silhouette in doorway works as cliffhanger |
| s09 | clip | Wan 2.2 | 203.7 s | 1 | Not reviewed | 0 | n/a | Yes | |

Owner to fill in: review the "Not reviewed" rows and overwrite any score you disagree with.

## Summary
| Method | Avg time/shot | Avg takes | Usable-clip rate | Cost/episode (est. 90 s = ~30 shots) | Avg consistency | Licence status |
|---|---|---|---|---|---|---|
| Placeholder cards | <1 s | 1 | n/a (test only) | $0 | n/a | n/a |
| Still + FFmpeg motion | ~8 s (still) + ~1 s | 1 | Not tested with real images in the final build | $0 | ~3 | FLUX schnell Apache-2.0 per search results (gated; card not read) |
| Wan 2.2 clip (own 24 GB GPU) | ~3.5 min | 1 | 4 of 4 reviewed clips usable; 5 not reviewed | $0 (needs a GPU you can use); ~1.7 GPU-hours per 30 clips (estimate) | ~3 (drifts between shots, stable within a clip) | Apache-2.0 per model card and GitHub |
| Free web tools | not tested | | | | | Unknown — test only until terms verified |
| Kaggle/Colab free GPU | not completed | | | | | Colab: FLUX did not fit, setup problems; Kaggle not completed |

## What this test does not show
- **No lip-sync.** Voices are generated separately; mouths will not match speech. This is the largest quality gap for a drama product.
- **Resolution is soft** (576x1024 upscaled). A 704x1280 run would be sharper but slower; not tested.
- **Character consistency across shots is mediocre** with FLUX schnell (no reference-image feature). 3/5 at best.
- Voice quality, pacing and overall watchability were not judged by Claude.
- Only a 29 s demo with 2 characters and one location was tested; a 1–2 minute episode needs ~3–5x as many shots.
- The GPU machine was shared; timings could shift if others used the card (nvidia-smi showed it idle at the start).
- Licence details were checked from search results and model cards where readable, not from legal review; see `LICENSES.md`.

## Recommendation (draft, owner decides)
1. **For visuals, use FLUX schnell stills → Wan 2.2 clips on a GPU with 24 GB or more.** In this test it produced watchable, cinematic clips at $0 with every shot working first time. Free Colab/Kaggle GPUs (15–16 GB) are marginal for FLUX and Wan and cost setup time.
2. **Fix consistency before scaling.** Next test: a method for keeping faces the same across shots that has a verified commercial licence, or generating many stills per shot and picking the best match (more takes, still $0).
3. **Fix the lip-sync gap** before any paid launch: test an open lip-sync model (licence must be checked first) or design shots so mouths are rarely visible (over-the-shoulder, back of head, off-screen speaker).
4. **Do not publish for money yet.** Keep the TEST ONLY label until `LICENSES.md` is fully verified (FLUX gated terms, espeak-ng GPL handling, fonts).
5. **Decision rule used:** pick the cheapest method with ≥70 % usable clips, consistency ≥4, and a verified commercial licence. Current status: usable rate passes (on the reviewed sample), consistency fails (≈3), licence not fully verified.

## Video QA of `out/demo_ai.mp4` (2026-11-13, automated checks + Claude's frame review)
Method: ffprobe/ffmpeg measurements (loudness, black/frozen frames, silence) and Claude viewed start/middle/end frames of all nine clips and one mid-shot frame of the final video. **Not done:** watching the video in motion, listening to the voices, A/V sync by ear. These need the owner.

| Check | Result |
|---|---|
| Format | 1080x1920, 30 fps, H.264 High, yuv420p, AAC 48 kHz stereo, 29.1 s, 16.6 MB. Pass |
| Black frames | None. Pass |
| Loudness | Was -25.8 LUFS (too quiet). **Fixed 2026-11-13: two-pass normalisation to -14.0 LUFS** (`--lufs`). Pass |
| Frozen frames | Were 3 holds of 0.43–0.63 s (s01, s02, s06). **Fixed: short clips are slowed by up to 1.3x instead of freezing; freezedetect now finds none.** Pass |
| Dead air | No music or ambience; silences of 1.3–4.3 s (longest over s04–s05). Quality issue, not a bug |
| Captions | Legible (white with black outline), inside the frame, max 2 lines. Label top-left readable. Pass; check against TikTok/Reels UI overlays before posting |
| Length | 29.1 s, inside the 20–30 s target. Pass |

Per-clip visual review (Claude, from frames):
| Clip | Motion | Problems |
|---|---|---|
| s01 | Slow push-in, key held up | Fine; fingers slightly odd |
| s02 | **Almost static** (the shrug/drift did not happen) | Weak motion |
| s03 | Walks toward camera, good | **Face and hair change from start to end; does not look like the s01 Mara** |
| s04 | Subtle, key and "Room 12" tag readable | Fine |
| s05 | Expressive, leans in then looks up | Beard/age differs from s02 |
| s06 | Turns head to profile | Loses the direct stare; fine |
| s07 | Head lifts | **End frame looks like a different, younger man** (identity morph inside the clip) |
| s08 | Nearly static, phone steady | Fine for the beat |
| s09 | Silhouette walks toward the door | Good cliffhanger frame |

Open risk: Claude cannot verify whether any generated face resembles a real person. Rule is "no real people's faces"; the owner should look at the faces with that in mind.

Fix list: ~~normalise loudness~~ done; ~~remove freeze holds~~ done; still open: add rain/ambience or music; re-roll s02, s03, s07 with other seeds; transcribe the audio with a speech-to-text tool to confirm the lines are intelligible (needs a new dependency, owner approval required).

## v3 clips (704x1280, motion prompts rewritten) and rebuild (2026-11-26)
Clips are `assets/clips_v3/` (made 2026-11-14/16 on the GPU machine; the run was not logged then). Method: `scripts/clip_motion.py` (frame-difference numbers) plus Claude viewing first/middle/last frames of every clip and 8 frames of the rebuilt video. **Not done:** watching in motion, listening, A/V sync by ear (owner).

| Clip | Motion step (old, same shot) | Frames review | Verdict |
|---|---|---|---|
| s01 | 0.61 (1.18) | Hand-and-fist held out, almost no movement. The alternate `s01_b` (1.37) shows the key swinging and a push-in | Use `s01_b` |
| s02 | 2.19 (0.63) | Turns from his back to profile, coat moves. Turns right (prompt said left). **Face and beard now clearly visible** | Fixed, but face visible |
| s03 | 6.36 (3.11) | Big puddle splash, strong movement. **Walks away from camera** (prompt said toward) | Good motion, wrong direction (harmless) |
| s04 | 1.05 (1.54) | Key and "Room 12" tag readable, small motion | Fine |
| s05 | 1.63 (2.14) | Turns and leans to camera, face fully visible | Good motion, mouth visible |
| s06 | 1.07 (0.91) | Eyes to camera, hand comes up at the end. Scarf/hair do not hide the mouth | Fine, mouth visible |
| s07 | 0.42 (1.41) | Silhouette, almost no movement | **Weaker than before; re-roll** |
| s08 | 1.62 (0.81) | Phone and red dot steady, hair moves | Fine for the beat |
| s09 | 0.59 (1.21) | Figure in doorway is small and barely walks | **Weaker than before; re-roll** |

Summary: motion is clearly better on s02, s03, s08 (and s01 via `s01_b`); worse on s07 and s09. Faces and mouths are visible in s01, s02, s05, s06, s08, so the lip-sync question (decision A or B in the GPU plan) is now real. Identity looks plausible between s01/s06/s08 (Mara) and s02/s05 (Ellis) in a frame review only; not measured. Claude cannot confirm that no face resembles a real person; the owner should look.

Rebuild `out/demo_v3.mp4` (`build.py --mode clip`, voices, sound, film grade, TEST ONLY label): 1080x1920, H.264/AAC, 30.4 s (slightly over the 30 s target), 16.5 MB, built in about 20 s. Loudness -14.1 LUFS, true peak -1.9 dBFS. No frozen or black frames found. Silences of 1.0-4.2 s between lines remain (longest at 9.7-13.9 s, around s04-s05).
