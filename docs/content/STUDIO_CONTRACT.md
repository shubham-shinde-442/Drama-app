# Studio pipeline contract (manager, 2026-12-06)

The content pipeline ("studio") turns a series bible + episode script into a finished 9:16 episode on two GPU machines (n6, n7: NVIDIA RTX PRO 4000 Blackwell, 24 GB VRAM, 59 GB RAM, Python 3.14 system, reached through `nst-cluster` with a password, so the owner runs GPU commands). Every specialist agent codes against this file. Change it only through the manager.

## Rules (owner, CLAUDE.md)
- Zero cash cost. Open models only, run on n6/n7. No paid API or service.
- Every model/tool needs a verified commercial-use licence (official LICENSE / model card, recorded in `LICENSES.md`) before its output may be published. Until then outputs carry the TEST ONLY label.
- No real people's faces or voices (no cloning a real voice, no face reference of a real person), no copyrighted characters, never remove watermarks.
- Claude cannot watch video or listen to audio: every quality judgement is a human (owner) review step, recorded in a picks file.

## Layout
```
series/<series_id>/bible.json            # characters, voices, locations, style (story agent)
series/<series_id>/refs/                 # approved character + location reference images
episodes/<series_id>/<ep>/episode.json   # script + shot list, schema v3 (below)
episodes/<series_id>/<ep>/work/<stage>/  # stage outputs, one file per shot (+ variants)
episodes/<series_id>/<ep>/work/<stage>/manifest.json
episodes/<series_id>/<ep>/picks.json     # owner choices per stage/shot
episodes/<series_id>/<ep>/out/           # final mp4 + .vtt + qa.json
studio/                                  # Python package (Python 3.12 on the GPUs; 3.12 .venv on the Mac)
studio/stages/<stage>.py                 # one module per stage
studio/workflows/<name>.json             # ComfyUI API-format workflows (if a stage uses ComfyUI)
studio/tests/                            # pytest, run on the Mac with no GPU
```
Old Phase 0 code (`pipeline/`, `scripts/`, `episodes/e01`, `episodes/e02`) stays untouched; studio may import helpers from `pipeline/` read-only.

## episode.json (schema v3)
```json
{
  "schema": 3, "series": "room-12", "episode": 1, "title": "Too Late",
  "format": {"width": 1080, "height": 1920, "fps": 30, "gen_width": 720, "gen_height": 1280},
  "target_seconds": 75,
  "shots": [{
    "id": "s01",                       // ^s\d{2}[a-z]?$
    "kind": "silent" | "talk",         // talk = a visible speaker with lip-sync
    "duration": 3.0,                   // seconds in the cut
    "beat": "hook" | "setup" | "turn" | "reveal" | "cliffhanger" | "...",
    "characters": ["mara"],            // ids from bible.json
    "location": "corridor",            // id from bible.json
    "camera": "close-up, slow push-in",
    "action": "Mara holds the brass key toward the lens.",
    "image_prompt": "...",             // keyframe prompt (stage keyframes)
    "motion_prompt": "...",            // video prompt (stage motion/talk)
    "end_frame_prompt": null,          // optional, first+last frame control
    "dialogue": [{"speaker": "mara", "line": "You're late.", "emotion": "cold", "start": 0.4}],
    "sfx": ["rain"], "music": "tension_low"
  }]
}
```
`bible.json` holds per character: `id, name, look, age_range, wardrobe[], voice {engine, voice_id_or_prompt, notes}, refs[] (paths)`; per location: `id, description, refs[]`; and `style` (global look prompt), `negative`, `palette`.

## Stages (order) and owners
| Stage | Module | Input | Output in `work/<stage>/` | Host |
|---|---|---|---|---|
| refs | `studio/stages/refs.py` | bible.json | character sheets + location plates (variants) -> owner approves into `series/<id>/refs/` | GPU |
| keyframes | `studio/stages/keyframes.py` | episode.json + approved refs | `sNN_vK.png` (3-4 variants) + similarity score | GPU (n6) |
| voices | `studio/stages/voices.py` | dialogue + bible voices | `sNN_<line>.wav` + timing json | GPU (n6) |
| motion | `studio/stages/motion.py` | picked keyframe (silent shots) | `sNN_vK.mp4` at gen size | GPU (n7) |
| talk | `studio/stages/talk.py` | picked keyframe + voice wav (talk shots) | lip-synced `sNN.mp4` | GPU (n6) |
| upscale | `studio/stages/upscale.py` | picked clips | 1080x1920 `sNN.mp4` | GPU (n7) |
| music | `studio/stages/music.py` | episode music cues | `cue_<name>.wav` | GPU |
| assemble | `studio/assemble.py` | final clips + voices + music + sfx | `out/<series>_<ep>.mp4` + `.vtt` | Mac or GPU (CPU, FFmpeg) |
| qa | `studio/qa.py` | out/ | `out/qa.json` (automated gates) | Mac |

Every stage module exposes `run(episode_dir: Path, shots: list[str] | None, *, dry_run: bool) -> dict` and a CLI `python -m studio.stages.<stage> --episode <dir> [--shots s01,s02] [--variants N] [--dry-run]`. `--dry-run` validates inputs and prints the jobs it would run, with no GPU and no model import, so it is testable on the Mac. Stages are resumable: skip shots whose output exists unless `--force`.

`manifest.json` per stage: `{ "<shot>": [{"file": "s01_v1.png", "model": "<repo>@<revision>", "seed": 1, "params": {...}, "took_s": 12.3, "score": 0.81 | null}] }`. Shared helpers (load/validate episode, write manifest, ComfyUI API client, picks) live in `studio/core.py` (orchestration agent); stage agents import them and never redefine them.

## Model registry
`studio/models.json`: one entry per model `{id, stage, repo, files[], revision, size_gb, vram_gb, licence, licence_url, commercial_ok: true|false|"unverified", verified_on, notes}`. Licence verifier owns the licence fields; stage agents add entries for the models they use with `commercial_ok: "unverified"`.

## Amendments (manager, 2026-12-06, from the core engineer's research)
- **CUDA:** ComfyUI now needs cu130 on NVIDIA; setup pins torch 2.14.1+cu130 (the build that ran on n7). Ignore older "CUDA 12.8+" notes.
- **Idempotent ComfyUI jobs:** every ComfyUI job uses `core.job_prompt_id(series, ep, stage, shot, variant, seed)` as its prompt_id, so a re-run after a dropped connection finds the job instead of queuing it twice.
- **Where stages run:** default is on the GPU box itself (`python -m studio.run --host local`, under nohup); the Mac drives ComfyUI through the tunnel only when convenient. Work dirs move with `setup/gpu/sync.sh`.
- **picks.json:** `{"<stage>": {"<shot>": "<file name>"}}` (core.read_picks / set_pick).
- **Validation:** episode.json is strict (unknown keys are errors except `x_*`, `notes`, `logline`); bible.json required keys/types are strict, unknown keys are warnings; `palette` may be a string, list or dict.
- **Model files:** download with `hf download <repo> <files> --revision <sha> --local-dir ~/studio/ComfyUI/models/<folder>/` (folder per ComfyUI convention: diffusion_models, text_encoders, vae, loras, upscale_models, ...) and record `repo@sha` in models.json. Non-ComfyUI tools (TTS, music) download into `~/studio-cache/hf` via HF_HOME. Each stage doc lists its exact download commands.
- **Tools licences:** ComfyUI and ComfyUI-VideoHelperSuite are GPL-3.0 (to verify); we run them, we do not ship them in the app.
- **Off-screen dialogue (story):** `silent` shots may carry dialogue that is heard but not lip-synced. Each dialogue line may set `"delivery": "onscreen" | "offscreen" | "phone"` (default `onscreen` on talk shots, `offscreen` on silent shots); `phone` gets a phone-line filter in post. Only `onscreen` lines go to the talk stage.
- **Sound names:** the post stage owns the list of allowed `sfx` and `music` cue names (in its stage doc); until then any lowercase name is accepted and post reports unknown ones.
- **Shot `notes`:** free text for humans; ignored by stages.
- **Locations:** 3–5 per series is writing guidance, not a validator rule.
- **Extra stages (model scout):** `interpolate` (after upscale, n7; RIFE) and `sfx` (GPU when idle) join the stage list in `core.STAGES`. Order: refs, keyframes, voices, motion, talk, upscale, interpolate, music, sfx, assemble, qa.
- **Chosen models:** `docs/content/MODEL_SHORTLIST.md` and `studio/models.json` are the source of truth for which model each stage uses (winner first, backup second). Only `commercial_ok: true` models may produce publishable output.
