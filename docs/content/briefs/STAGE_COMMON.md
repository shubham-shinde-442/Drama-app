# Common brief for studio stage builders (manager, 2026-12-06, HEAD 6277eab)

Repo /Users/newtonuser/testapp, branch free-launch-mode. Do NOT commit or push; the manager does.

## Read first (binding)
- docs/content/STUDIO_CONTRACT.md (layout, episode.json v3, stages, amendments at the end).
- docs/content/MODEL_SHORTLIST.md + studio/models.json: the chosen winner/backup per stage and their licences. Use the winner; build the backup path only if cheap.
- studio/core.py (the core API: load_episode, select_shots, episode_paths, manifest/picks helpers, GPUJob, ComfyClient, job_prompt_id, substitute, load_workflow). Import it; never redefine it.
- docs/content/GPU_SETUP.md (how n6/n7 are set up: ~/studio/ComfyUI, ~/studio-venv Python 3.12, torch 2.14.1+cu130, HF_HOME=~/studio-cache/hf).
- The pilot: episodes/room-12/e01/episode.json and series/room-12/bible.json.

## Research first (thorough web research; cite URLs; mark "verified (url)" vs "belief")
Find the current best-practice way to run YOUR models at the highest quality that fits a 24 GB Blackwell card (RTX PRO 4000, sm_120): official repo/model card settings (resolution, steps, CFG/shift, samplers, fp8 vs bf16, block swap, speed LoRAs and their licences), the recommended ComfyUI nodes/workflows (official ComfyUI templates first, then well-maintained custom nodes, pinned to a commit and with their licence), known failure modes and fixes, and prompt-writing guidance for that model. Prefer official sources over blogs; if they conflict, say which you trust.

## Hardware facts
n6 and n7: NVIDIA RTX PRO 4000 Blackwell, 24 GB VRAM, 59 GB RAM, Linux, no root, reached via `ssh -J nst-cluster` with a password (the owner runs GPU commands; you cannot log in, do not try). Default: stages run ON the GPU box (`python -m studio.run --host local`).

## Rules
- Only your listed files. Need another file (core, contract, another stage)? STOP that part, report Needs-manager with the exact change.
- Every stage: `run(episode_dir, shots=None, *, dry_run=False, force=False, variants=None) -> dict` + CLI `python -m studio.stages.<stage> --episode <dir> [--shots] [--variants N] [--dry-run] [--force]`. Dry run imports no ML library and returns `{"jobs": [GPUJob.to_dict(), ...]}`; resumable via core.output_done; manifest entries via core.manifest_entry/add_manifest_entry with `model` = `repo@revision` from models.json; ComfyUI jobs use job_prompt_id.
- ComfyUI workflows go in studio/workflows/<stage>_<name>.json in API format, with node titles you substitute by `@<title>.<input>`; keep node/model pins documented. Non-ComfyUI backends (plain Python scripts for TTS/music) live in your stage module or a `studio/backends/<name>.py` file you own, importing ML libraries lazily inside functions.
- Model downloads: write `setup/gpu/models_<your-area>.sh` (idempotent; `hf download <repo> <files> --revision <sha> --local-dir ~/studio/ComfyUI/models/<folder>/`; custom nodes by git clone at a pinned commit; print sizes; never delete). Reuse revisions from models.json.
- Zero cost; only models with commercial_ok true for publishable output (others may be wired only behind an explicit `--allow-unverified` flag that marks outputs TEST ONLY in the manifest). No real people's faces/voices; no voice cloning of real people; never remove watermarks.
- Claude cannot see/hear outputs: every creative choice ends in owner picks (picks.json) plus automatic scores where possible.
- Tests: studio/tests/test_stage_<stage>.py with no GPU and no ML imports: dry-run job lists for the pilot, workflow substitution keys exist, resume skip, manifest entries, error messages on missing picks/refs. Run `.venv-studio/bin/python -m pytest studio/tests -q` (all must pass; another stage agent's in-progress failure: note it, don't fix it).
- Docs: docs/content/stages/<AREA>.md: what the stage does, exact owner commands, settings and why (with sources), expected time per shot on 24 GB (estimate, marked belief), known failure modes, what the owner reviews.

## Report (concise)
pass/fail per check with counts; files created; settings chosen and why (top sources); owner commands to run the stage on the pilot; then one line each: Skipped or could not run / Deviated / Needs-manager / Risks. Timebox 75 minutes; on expiry stop and report partial results.
