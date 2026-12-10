# GPU setup runbook (n6 / n7) — for the owner

You run these commands; Claude cannot log in (the machines need your password). Everything the studio puts on a GPU machine lives in three private folders in your home folder: `~/studio` (code, ComfyUI, logs), `~/studio-venv` (Python), `~/studio-cache` (downloaded models). Nothing needs root. Nothing outside those folders is changed, except the small `uv` program in `~/.local/bin`.

**Old leftovers (your cleanup item, not done by these scripts):** earlier sessions left `~/gen-work`, `~/gen-cache` (about 69 GB), `~/gen-venv`, and possibly `~/gen2-*` folders on the GPU machine. The studio scripts never touch them. Delete them yourself when you no longer need them (`du -sh ~/gen-* ~/gen2-*` first), and revoke the old Hugging Face token at https://huggingface.co/settings/tokens.

## Once per machine (about 20-30 min, about 10 GB download)

1. **Check the machine is free.** Log in: `ssh -J nst-cluster <user>@nst-n6` (n7 is `nst-n7`; the user is the one in your `~/.ssh/config` entry for `nst-cluster`). Run `nvidia-smi`. If someone else's job is using most of the 24 GB, wait or ask. Log out (`exit`).
2. **Copy the code (on the Mac, repo folder):** `setup/gpu/sync.sh code n6`. Copies `studio/`, `pipeline/`, `setup/` (a few MB) to `~/studio/repo` on n6. You type the password (maybe twice: jump host and n6).
3. **Install (on n6):** log in again, then `bash ~/studio/repo/setup/gpu/setup_node.sh`. It prints disk, GPU and RAM first, then installs, skipping anything already done:
   - `uv` 0.13.9 (a ~40 MB program that installs Python) into `~/.local/bin`
   - Python 3.12 (~30 MB) into `~/studio/python`, and a venv `~/studio-venv`
   - PyTorch 2.14.1 for CUDA 13.0 (~3-4 GB; the same version that worked on n7 in November)
   - ComfyUI v0.46.0 and its packages (~1 GB) into `~/studio/ComfyUI`, plus pinned custom nodes (VideoHelperSuite)
   - the Hugging Face download tool
   It ends with "Done". If it stops with an error, copy the last 30 lines to Claude. Re-running is safe.
   Optional faster attention: `WITH_SAGE=1 bash ...setup_node.sh` (only works if `nvcc` exists on the machine; skipped otherwise; ComfyUI works without it).
4. **Repeat steps 1-3 for n7** (`n6` -> `n7`).

## Each working session

5. **Start ComfyUI (on the GPU machine):** `bash ~/studio/repo/setup/gpu/start_comfy.sh`. It runs in the background (survives a dropped SSH connection), listens only on the machine itself (other users cannot reach it), and writes `~/studio/logs/comfy.log`. `... start_comfy.sh status` / `... stop`.
6. **Cache folder and Hugging Face token:** in the same login, `export HF_HOME=~/studio-cache/hf`; for gated models also `read -s HF_TOKEN && export HF_TOKEN` and paste the token (nothing is shown, nothing is saved to disk). Do this again after every reconnect. Do not use `hf auth login`: it saves the token in a file.
7. **Models:** each stage's instructions list exactly which files to download and how big they are (stage agents add them). Downloads go into `~/studio-cache`. If a download stalls, run the same command again; it continues where it stopped.
8. **Send the episode (on the Mac):** `setup/gpu/sync.sh push n6 episodes/<series>/<ep>` (also sends `series/<series>/` bible and approved refs).
9. **Run a stage (on the GPU machine)**, always in the background because the connection drops:
   `cd ~/studio/repo && nohup ~/studio-venv/bin/python -m studio.run --episode episodes/<series>/<ep> --stages keyframes --host local > ~/studio/logs/run.log 2>&1 &`
   Check with `tail -f ~/studio/logs/run.log` (Ctrl-C stops watching, not the job). Add `--dry-run` first to see the list of jobs without using the GPU. Re-running skips finished shots.
10. **Bring results back (on the Mac):** `setup/gpu/sync.sh pull n6 episodes/<series>/<ep> keyframes`. Review on the Mac and record your choices in `picks.json`.
11. **n6 -> n7:** the two machines share no disk. To give n7 the picked keyframes: pull from n6 (step 10), then `setup/gpu/sync.sh push n7 episodes/<series>/<ep>`.
12. **Optional, run from the Mac instead:** `setup/gpu/sync.sh tunnel n6` in one terminal (keeps a tunnel open: n6 -> `localhost:8186`, n7 -> `8187`), then `--host n6` in `studio.run`. Only for ComfyUI stages; files still need `push`/`pull`.

## End of a session / final cleanup

13. **Stop ComfyUI:** `bash ~/studio/repo/setup/gpu/start_comfy.sh stop`. `unset HF_TOKEN`.
14. **Remove everything (only when the project is done on that machine):** pull results first, then `bash ~/studio/repo/setup/gpu/cleanup.sh`. It shows sizes and asks you to type `yes`. `--keep-cache` keeps the downloaded models. It removes only `~/studio`, `~/studio-venv`, `~/studio-cache`, and lists the old `~/gen-*` folders for you without touching them.
15. Revoke the Hugging Face token if you are done.

## Rough disk budget per machine
Software ~6 GB. Models depend on the stages chosen (Phase 0: FLUX ~34 GB, Wan 2.2 5B ~30 GB). Plan for 60-120 GB in `~/studio-cache`; check `df -h ~` before step 7.

---

## Sources and research notes (checked 2026-12-06)
"verified (url)" = read on the official page/source on 2026-12-06. "belief" = not confirmed from an official source.

**ComfyUI as a job server**
- Install: manual `git clone` + `pip install -r requirements.txt`; comfy-cli is the CLI alternative (`pip install comfy-cli && comfy install`). Python 3.12-3.14 recommended. "cu130 or above is required on Nvidia 20 series and above". verified (https://github.com/Comfy-Org/ComfyUI/blob/master/README.md, https://github.com/Comfy-Org/ComfyUI/blob/master/docs/installation.md). The repo moved from comfyanonymous/ComfyUI to Comfy-Org/ComfyUI (both URLs resolve) — verified (same).
- We use a pinned git tag (v0.46.0, released 2026-11-18) rather than comfy-cli, for reproducibility; custom nodes are git-cloned at pinned commits. Releases: verified (https://api.github.com/repos/Comfy-Org/ComfyUI/releases). comfy-cli offers `comfy node install` and snapshots — verified (https://github.com/Comfy-Org/comfy-cli/blob/main/README.md).
- HTTP API (source of v0.46.0 / master `server.py`): `POST /prompt` with `{"prompt": <API-format workflow>, "client_id", "prompt_id"?}` returns `{"prompt_id", "number", "node_errors"}`, or HTTP 400 with `error` + `node_errors`. A client-chosen `prompt_id` (canonical UUID) is accepted — the studio uses deterministic UUIDs so a re-run finds the job instead of queuing it twice. `GET /history/{prompt_id}` returns `{prompt_id: {prompt, outputs, status: {status_str: success|error, completed, messages}}}`. `GET /view?filename&subfolder&type` returns a file. `POST /upload/image` multipart fields `image`, `type`, `subfolder`, `overwrite` returns `{name, subfolder, type}`. `GET /queue`, `POST /queue` (clear/delete), `POST /interrupt`, `POST /free`, `GET /system_stats`, `GET /object_info`. Websocket `/ws?clientId=` sends `status`, `executing` (node null = done), `progress`, etc. verified (https://github.com/Comfy-Org/ComfyUI/blob/v0.46.0/server.py, https://github.com/Comfy-Org/ComfyUI/blob/master/execution.py, https://github.com/Comfy-Org/ComfyUI/blob/master/script_examples/websockets_api_example.py). The studio client polls `/history` (no websocket library needed, stdlib only).
- Workflows must be exported in API format ("Save (API)" in the editor: `{node_id: {class_type, inputs, _meta.title}}`). verified (same example script; menu name: belief).
- Flags in v0.46.0: `--listen` (default 127.0.0.1), `--port` (8188), `--input-directory`, `--output-directory`, `--offline`, `--disable-auto-launch`, `--reserve-vram GB`, `--lowvram` ("Doesn't do anything if dynamic vram is enabled"), `--novram`, `--use-sage-attention`, `--use-flash-attention`, cache modes. verified (https://github.com/Comfy-Org/ComfyUI/blob/v0.46.0/comfy/cli_args.py, master cli_args.py for the help texts). README: "Remove all command line flags from ComfyUI. All of the command line flags that people claim improve performance do the opposite." verified (README) — so start_comfy.sh sets none; add `--reserve-vram` only if another user's job shares the card.
- Block swap for big video models: a ComfyUI-WanVideoWrapper feature, not core ComfyUI; core uses its own automatic offloading. belief.

**Blackwell + PyTorch**
- `torch 2.14.1+cu130` wheels exist for cp312 Linux x86_64 on https://download.pytorch.org/whl/cu130/torch/ — verified (index listing). cu128 wheels stop at torch 2.11 — verified (https://download.pytorch.org/whl/cu128/torch/). torch 2.14.1+cu130 ran on n7's RTX PRO 4000 (sm_120) on 2026-11-13 — verified (GPU_SESSION_PLAN.md progress log, our own run).
- uv: standalone installer `curl -LsSf https://astral.sh/uv/<ver>/install.sh | sh`, no root; env `UV_INSTALL_DIR`, `UV_NO_MODIFY_PATH`, `UV_PYTHON_INSTALL_DIR`, `UV_CACHE_DIR` exist — verified (https://docs.astral.sh/uv/getting-started/installation/, https://docs.astral.sh/uv/reference/environment/). PyTorch via `--index-url https://download.pytorch.org/whl/cu130` — verified (https://docs.astral.sh/uv/guides/integration/pytorch/).
- SageAttention 2.2.0: `pip install sageattention==2.2.0 --no-build-isolation`, needs CUDA >= 12.8 for Blackwell, builds from source (needs `nvcc`); SageAttention3 is Blackwell-specific but README recommends SA2 for precision — verified (https://github.com/thu-ml/SageAttention/blob/main/README.md). Whether n6/n7 have `nvcc`: unknown. Prebuilt wheels: belief (community builds, not official). FlashAttention on sm_120: belief (not checked).
- fp8 vs fp16 on 24 GB: Phase 0 needed 4-bit FLUX and VAE tiling + `expandable_segments` for Wan 5B at 704x1280 (our run). fp8 weights halve memory vs bf16 with a small quality loss and Blackwell has fp8 tensor cores — belief. ComfyUI README recommends its native int8/w6a8 formats over GGUF — verified (README).

**Hugging Face downloads**
- `hf download <repo> [files] --revision <commit> --include/--exclude --local-dir`; cache under `HF_HOME` (default `~/.cache/huggingface`), `HF_HUB_CACHE` = `$HF_HOME/hub`; `HF_TOKEN` env overrides a stored token; `hf auth login` stores the token in `$HF_HOME/token` — verified (https://huggingface.co/docs/huggingface_hub/guides/cli, https://huggingface.co/docs/huggingface_hub/package_reference/environment_variables). Re-running a stalled download resumes — verified by our Phase 0 run (GPU_SESSION_PLAN.md); hf_xet backend is the default transfer for Xet repos — belief.
- Pin a commit hash (`--revision <40-char sha>`), not `main`, and record it in `studio/models.json` (`repo@revision`).

**Two machines, no shared disk**
- `rsync -e "ssh -J nst-cluster"` is plain OpenSSH ProxyJump — belief (standard behaviour, not re-read). macOS ships `openrsync` (protocol 29); the flags used (`-a --partial --relative --exclude --dry-run`) were accepted locally — verified (local test, 2026-12-06). Jobs are idempotent: stages skip existing non-empty outputs, ComfyUI jobs use deterministic prompt ids, manifests/picks are written atomically.

## Measure, wipe and reload with one command each (from the Mac, 2026-12-10)
    setup/gpu/n7.sh usage                    # disk per folder, GPU time our stages recorded, what else is on the machine
    setup/gpu/n7.sh cleanup                  # copies results to the Mac, then deletes ~/studio, ~/studio-venv, ~/studio-cache (asks you first)
    setup/gpu/n7.sh cleanup --keep-models    # same, but the big model files stay in ~/studio-cache/models_keep (reload is then instant)
    setup/gpu/n7.sh setup                    # bring-up on a clean machine: code, uv, Python 3.12, PyTorch cu130, ComfyUI, voice venv
Then `voices`, `videotest` or `identitytest`: they download the models they need on first use and refuse to start if `setup` has not been run.
Old `~/gen-*` and `~/gen2-*` folders are never touched; delete them yourself after `du -sh`.
