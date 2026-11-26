# GPU runbook for n7, 2026-11-17 (YOU run these; Claude never connects to n7)
Goal: test Z-Image-Turbo (stills) and LTX-2.5 (video with audio) on the 24 GB card. Voice (ZONOS3-Mini) is tested on the Mac, not here.
Everything lives in NEW folders `~/gen2-work`, `~/gen2-cache`, `~/gen2-venv`. Paste the output of each phase back to Claude.
Facts used (read 2026-11-17): LTX-2.5 weights are gated on Hugging Face (accept the terms with your account), selective download about 66 GiB; Z-Image-Turbo about 33 GB, not gated; LTX install uses `uv`, pins torch 2.13 + cu132; for small GPUs LTX suggests `--quantization fp8-cast --offload cpu|disk`. UNVERIFIED: that LTX-2.5 fits and runs on this card; the image-conditioning flag name (Phase 5 finds it with `--help`).

## Phase 0: look first (read-only)
    hostname; whoami; date
    nvidia-smi
    free -g
    df -h ~
    python3 --version
    ls -la ~
    du -sh ~/gen-work ~/gen-cache ~/gen-venv 2>/dev/null
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep
Check: GPU idle (no one else's job), at least 120 GB free, RAM figure (LTX needs about 70 GB RAM for `--offload cpu`, else use `--offload disk`). Ask the admins for the GPU time first.

## Phase 1: remove the OLD session (only if Phase 0 shows these folders; only these three names)
    du -sh ~/gen-work ~/gen-cache ~/gen-venv
    chmod -R u+w ~/gen-cache
    rm -r ~/gen-work ~/gen-cache ~/gen-venv
    ls ~
Then revoke the old Hugging Face token on huggingface.co (Settings, Access Tokens) and create a NEW Read token (fine-grained tokens need "read gated repos").

## Phase 2: accept the LTX terms (browser, your account)
Read https://github.com/Lightricks/LTX-2/blob/main/LICENSE-2_x first: section 2.1 (free below $10M annual revenue, paid licence at or above) and Attachment A (restrictions). Then open https://huggingface.co/Lightricks/LTX-2.5 and accept the terms. This is a legal acceptance: only you can do it.

## Phase 3: setup (about 10 min; all inside gen2-*)
    mkdir -p ~/gen2-work/tmp ~/gen2-cache
    chmod 700 ~/gen2-work ~/gen2-cache
    python3 -m venv ~/gen2-venv && chmod 700 ~/gen2-venv
    source ~/gen2-venv/bin/activate
    export HF_HOME=~/gen2-cache UV_CACHE_DIR=~/gen2-cache/uv UV_PYTHON_INSTALL_DIR=~/gen2-work/pythons TMPDIR=~/gen2-work/tmp
    read -s -p "HF token: " HF_TOKEN; export HF_TOKEN; echo
    pip install --no-cache-dir uv "huggingface_hub[cli]"
    pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cu130
    python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
(cu130 is what worked on 2026-11-13: torch 2.14.1+cu130 on Python 3.14.)
After any disconnect: re-run the `source` and `export` lines and the `read -s` line.

## Phase 4: Z-Image-Turbo stills (about 33 GB download)
On the Mac: `scp -J <jump> scripts/gen_zimage.py scripts/requirements-gpu.txt shots.json <you>@n7:~/gen2-work/`
On n7:
    cd ~/gen2-work
    pip install --no-cache-dir -r requirements-gpu.txt
    nohup python gen_zimage.py --only s01,s05 --variants 2 > zimage_test.log 2>&1 &
    tail -f zimage_test.log        # Ctrl-C to stop watching; the job keeps running
If the 2 test shots look right (copy back and look), run all: `nohup python gen_zimage.py --variants 3 > zimage_all.log 2>&1 &`
Check download progress with: `ls -l ~/gen2-cache/hub/*/blobs/*.incomplete`

## Phase 5: LTX-2.5 (about 66 GiB download)
    cd ~/gen2-work
    git clone https://github.com/Lightricks/LTX-2.git && cd LTX-2
    uv sync --extra natten --python 3.12
(`--python 3.12` downloads a small CPython into ~/gen2-work/pythons; the repo's pinned torch wheels target that.)
    nohup hf download Lightricks/LTX-2.5 \
      diffusion_models/ltx-2.5-22b-distilled-transformer-bf16.safetensors \
      text_encoders/gemma4-12b-with-proj-ltx-2.5-bf16.safetensors \
      vae/ltx-2.5-video-vae-bf16.safetensors \
      vae/ltx-2.5-audio-vae-bf16.safetensors \
      latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors \
      --local-dir models/ltx-2.5 > ~/gen2-work/dl_ltx.log 2>&1 &
Wait for it (`tail ~/gen2-work/dl_ltx.log`; re-run the same command if it stalls: it resumes). Then:
    uv run python -m ltx_pipelines.distilled --help | grep -i -E "image|cond|height|width|frame|audio|fps|resolution"
Paste that output to Claude: it tells us the flag that starts a clip from one of our stills. Then a smoke test (text only):
    mkdir -p ~/gen2-work/out
    M=models/ltx-2.5
    nohup uv run python -m ltx_pipelines.distilled \
      --transformer-path $M/diffusion_models/ltx-2.5-22b-distilled-transformer-bf16.safetensors \
      --text-encoder-path $M/text_encoders/gemma4-12b-with-proj-ltx-2.5-bf16.safetensors \
      --video-vae-path $M/vae/ltx-2.5-video-vae-bf16.safetensors \
      --audio-vae-path $M/vae/ltx-2.5-audio-vae-bf16.safetensors \
      --spatial-upsampler-path $M/latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors \
      --num-frames 121 --seed 42 --quantization fp8-cast --offload disk \
      --output-path ~/gen2-work/out/smoke.mp4 \
      --prompt "A woman in a red wool coat stands on a rain-soaked rooftop car park at night, neon glow, she holds a brass key toward the camera, slow push-in, rain falling. She says in a quiet tight voice: Eight years. You let me think it was an accident." \
      > ~/gen2-work/smoke.log 2>&1 &
    tail -f ~/gen2-work/smoke.log ; nvidia-smi   # in a second terminal
n7 has 59 GB RAM (about 43 GB available, shared): start with `--offload disk` so we do not exhaust RAM for other users. Watch `free -g` in a second terminal; only try `--offload cpu` if available RAM stays above about 60 GB. Do not start this while gen_zimage.py is still running. If it fails, paste the last 40 lines of smoke.log.

## Phase 6: copy results back (run on the Mac)
    scp -J <jump> -r <you>@n7:~/gen2-work/gen_out ./gen2_out
    scp -J <jump> <you>@n7:~/gen2-work/out/smoke.mp4 ./gen2_out/
Also note: seconds per still (timing_zimage.json), seconds per clip, peak VRAM from nvidia-smi.

## Phase 7: clean up (same session, when done)
    deactivate; unset HF_TOKEN HF_HOME UV_CACHE_DIR UV_PYTHON_INSTALL_DIR TMPDIR
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep   # nothing of yours running
    du -sh ~/gen2-work ~/gen2-cache ~/gen2-venv
    chmod -R u+w ~/gen2-work ~/gen2-cache
    rm -r ~/gen2-work ~/gen2-cache ~/gen2-venv
    ls ~
Then revoke the Hugging Face token on huggingface.co.
