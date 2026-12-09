# Voice test runbook for nst-n7, from a clean machine, 2026-12-08 (YOU run these; Claude never connects to n7)
Goal: hear whether Qwen3-TTS (Apache-2.0) gives the Room 12 characters expressive, consistent voices, instead of the flat Kokoro placeholders. Qwen3-TTS-12Hz-1.7B-VoiceDesign designs a voice from a description and takes emotion instructions; the 1.7B-Base model re-speaks lines in a reference clip of that designed voice.
**Starting point:** you said the old files and folders on n7 are gone. Phase 0 confirms the real state; if anything old is still there, tell Claude before going on.
**Status: UNTESTED.** Commands come from the studio setup scripts (`setup/gpu/`, `docs/content/GPU_SETUP.md`) and from the Qwen3-TTS README and model cards read on 2026-12-08 (github.com/QwenLM/Qwen3-TTS). Not stated by the authors: torch/CUDA versions, VRAM, speed, Apple Silicon support, a recommended reference-clip length, and whether the Base model follows emotion instructions. The import path (`qwen_tts`) and the `sdpa` option are our assumptions. Nothing here runs on the Mac (8 GB RAM).
Standard layout (no root): `~/studio` (code, ComfyUI, logs), `~/studio-venv` (Python for ComfyUI and the stages), `~/studio-cache` (downloaded models). The voice test adds `~/studio/voice-venv` and `~/studio/voice_test`. Paste the output of each phase back to Claude. n7 is shared: ask the admins for GPU time first, and do not start if someone else's job is on the GPU.
Designed voices only. Never use a real person's recording as a reference.

## Shortcut: one command from the Mac (use this instead of pasting the phases below)
Run from the repo folder on the Mac:
    setup/gpu/n7.sh keys        # ONE TIME: installs your Mac's SSH key (you type the password a few times); no passwords after that
    setup/gpu/n7.sh status      # is the GPU free, who uses it
    setup/gpu/n7.sh voices      # voice test on all Room 12 lines: checks the GPU is free, copies code, runs the job on n7, waits, copies results back, checks timings
    setup/gpu/n7.sh voices --wait   # same, but waits (up to 3 h) while someone else's job holds the GPU
Without `keys` you type the password once and the connection is reused for 30 minutes. The script never starts a job while another job holds more than 9 GB of the GPU (override: `FORCE=1`). `DRY=1 setup/gpu/n7.sh voices` prints every command without running it. First-time machine setup (Phases 2 and 3) is already done on n7; the phases below remain the manual route.

## Phase 0: look first (read-only; on n7)
    ssh -J nst-cluster shubham@nst-n7        # password(s) for the jump host and n7
    hostname; whoami; date
    nvidia-smi
    free -g
    df -h ~
    python3 --version
    ls -la ~
    du -sh ~/studio ~/studio-venv ~/studio-cache ~/gen-work ~/gen-cache ~/gen-venv ~/gen2-work ~/gen2-cache ~/gen2-venv 2>/dev/null
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep
Check: GPU idle (nobody else's job in `nvidia-smi`); at least 30 GB free for this test, and 100+ GB before the video models come later. Expect no `studio*`, `gen-*` or `gen2-*` folders. Even if they are all gone, the old Hugging Face token still exists on huggingface.co (CLAUDE.md lists it as yours to revoke): revoke it at https://huggingface.co/settings/tokens, since it is not stored on n7. Log out with `exit`.

## Phase 1: copy the code and the test files (on the Mac, repo folder)
    cd /Users/newtonuser/testapp
    .venv/bin/python -m studio.voice_pack episodes/room-12/e01 episodes/room-12/e02 episodes/room-12/e03
    setup/gpu/sync.sh code n7
    ssh -J nst-cluster shubham@nst-n7 'mkdir -p ~/studio/voice_test && chmod 700 ~/studio'
    scp -J nst-cluster out/voice_test/voice_pack.json scripts/voice_test_qwen3.py shubham@nst-n7:~/studio/voice_test/
`sync.sh code` copies `studio/`, `pipeline/` and `setup/` (a few MB) to `~/studio/repo`. `sync.sh` reads your user name (`shubham`) from the `nst-cluster` entry in `~/.ssh/config` and reaches the machine as `nst-n7`; override with `GPU_USER=` or `NODE_PREFIX=` if needed. `voice_pack.json` has 51 lines from episodes 1-3 and the four character voice descriptions; re-run the first command if the scripts change.

## Phase 2: base setup (on n7; about 10-20 min; the standard studio install)
    bash ~/studio/repo/setup/gpu/setup_node.sh
It prints disk, GPU and RAM, then installs: `uv`, Python 3.12 into `~/studio/python`, a venv `~/studio-venv`, PyTorch 2.14.1+cu130 (the build that ran on this card on 2026-11-13), ComfyUI v0.46.0 and the VideoHelperSuite node. It skips finished steps, so a re-run is safe, and it needs no Hugging Face token. The voice test does not use ComfyUI, but the video stages later do, so we install it once now.
Paste the last 30 lines, especially the `torch ... cuda ... available: True` line and the GPU name.

## Phase 3: separate voice environment (on n7)
`qwen-tts` pins `transformers==4.57.3` and `accelerate==1.12.0`; we have not checked them against ComfyUI's requirements, so the voice model gets its own venv.
    export PATH="$HOME/.local/bin:$PATH" UV_PYTHON_INSTALL_DIR=~/studio/python UV_CACHE_DIR=~/studio-cache/uv HF_HOME=~/studio-cache/hf
    mkdir -p ~/studio/tmp && export TMPDIR=~/studio/tmp
    uv venv --python 3.12 ~/studio/voice-venv
    uv pip install --python ~/studio/voice-venv/bin/python torch==2.14.1 torchaudio --index-url https://download.pytorch.org/whl/cu130
    uv pip install --python ~/studio/voice-venv/bin/python qwen-tts soundfile numpy
    ~/studio/voice-venv/bin/python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
    ~/studio/voice-venv/bin/python -c "import qwen_tts; print('qwen_tts import ok')"
    uv pip list --python ~/studio/voice-venv/bin/python | grep -i -E "^(torch|transformers|accelerate|qwen)"
**After the install, torch must still show a `+cu130` build and `True`.** If `qwen-tts` replaced it, re-run the torch line with `--reinstall`. We skip flash-attn (long compile, heavy on RAM on a shared machine). After any disconnect, re-run the `export` lines. Paste the three check outputs. If `import qwen_tts` fails, run `~/studio/voice-venv/bin/pip show qwen-tts` and paste it: the import path is our assumption.

## Phase 4: smoke test (4 lines; the first run downloads about 9 GB of models)
    export HF_HOME=~/studio-cache/hf          # after every reconnect
    cd ~/studio/voice_test
    nvidia-smi                                 # nobody else on the GPU
    nohup ~/studio/voice-venv/bin/python voice_test_qwen3.py --pack voice_pack.json --mode both --limit 4 > smoke.log 2>&1 &
    tail -f smoke.log                          # Ctrl-C stops watching; the job keeps running
    ls -l ~/studio-cache/hf/hub/*/blobs/*.incomplete     # download progress
Expected: one reference clip per speaker, then 4 lines in `design` mode and 4 in `clone` mode, each with its length against the time budget, then peak VRAM. If a model asks for a Hugging Face token, the repo is gated: stop and tell Claude (never paste a token into the chat; use `read -s HF_TOKEN && export HF_TOKEN` as in `GPU_SETUP.md`). If it fails, paste the last 40 lines of `smoke.log`. Known upstream issues (titles only, not read): echo or noise at the start of clips (#119, #219, #386), the voice-clone output echoing the end of the reference (#341), a hang on mixed-script input (#318). Copy `voice_out/` back (Phase 6) and listen to the smoke test before the full run.

## Phase 5: full run (51 lines x 2 modes)
    nohup ~/studio/voice-venv/bin/python voice_test_qwen3.py --pack voice_pack.json --mode both > full.log 2>&1 &
Time is unknown: take the seconds per line from the smoke test and multiply by about 100. Do not run other GPU jobs at the same time. The script skips files that already exist, so a re-run resumes.

## Phase 6: copy results back and check the timing (on the Mac)
    cd /Users/newtonuser/testapp
    mkdir -p out/voice_test
    rsync -a --partial -e "ssh -J nst-cluster" shubham@nst-n7:~/studio/voice_test/voice_out/ out/voice_test/gen_out/
    .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json out/voice_test/gen_out/design
    .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json out/voice_test/gen_out/clone
`--check` lists lines whose real spoken length is longer than their shot allows. Expressive delivery is slower than Kokoro, so expect some overruns: those lines need a shorter line, a faster delivery, or a longer shot (up to 5.06 s). Also note from `timing.json`: seconds per line and peak VRAM, and paste both back.

## Phase 7: listen and rank (you; Claude cannot hear audio)
Files: `out/voice_test/gen_out/{design,clone}/<id>.wav`, and the reference clips in `ref/`. Start with these ten:

| Line id | Speaker | Emotion note | Text |
|---|---|---|---|
| e01_s01_0 | Mara | cold fury | You swore it was an accident. Then why keep this? |
| e02_s05_0 | Mara | pleading, cracked | Eight years. Why hide from me? |
| e02_s07_0 | Mara | broken, quiet | I buried an empty box for you. |
| e02_s16_0 | Mara | stunned, thin | That's me. I don't remember this. |
| e02_s11_0 | Ellis | whispered, desperate | Don't, Mara. Whatever it says, don't. |
| e03_s08_0 | Ellis | flat, defeated | It was never a hotel key. |
| e03_s11_0 | Ellis | grim, quiet | Only twelve were ever cut. His circle holds them. |
| e02_s06_0 | Jonah | hoarse, flat | Because the dead stay safe, Mara. |
| e01_s20_0 | Warden | calm, warm, smiling | Hello, Ellis. Is she there? |
| e03_s01_1 | Warden | calm, warm, smiling | Good girl. (the phone filter is added later, not here) |

For each, answer: (1) Does it sound like a person, not a reader? (2) Is the emotion the one in the note? (3) Is it the same person as their other lines (compare `design` against `clone`)? (4) Any wrong, missing or slurred words, echo or noise at the start? (5) Does the Jonah rasp stay audible, and does Warden sound warm and almost trustworthy? Then rank per character: `design` (more emotion, voice may drift) or `clone` (same voice, maybe flatter), and say if neither is good enough. Paste the answers to Claude. If neither mode is good enough, the next candidates in `studio/models.json` are ZONOS3-Mini and Chatterbox, both Apache or MIT.

## Phase 8: tidy up (on n7; the machine stays set up for the video stages)
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep   # nothing of yours running
    du -sh ~/studio/voice-venv ~/studio/voice_test ~/studio-cache/hf
    chmod -R u+w ~/studio/voice-venv ~/studio/voice_test
    rm -r ~/studio/voice-venv ~/studio/voice_test
Keep the Mac copy of `voice_out` first. The downloaded voice models stay in `~/studio-cache/hf` (about 9 GB) because the studio `voices` stage will use them. Removing everything is `bash ~/studio/repo/setup/gpu/cleanup.sh` (asks you to type `yes`); do that only when the project is finished on n7. No Hugging Face token was used, so nothing new to revoke.

## What happens next
- **Claude:** rebuilds the animatics with the winning voices (`animatic_v2`) so you judge the pacing on real delivery, fixes the overruns in the scripts, and records the chosen engine in the bible (`voice.engine`). The animatic gate (G3) is only approved after that rebuild.
- **Video test session on the same machine:** the Wan 2.2 A/B in `docs/HQ_VIDEO_PLAN.md`, following steps 5-10 of `docs/content/GPU_SETUP.md` (start ComfyUI, tunnel with `setup/gpu/sync.sh tunnel n7`, push an episode with `sync.sh push n7 episodes/room-12/e01`). Claude will write that runbook once the voices are decided.
- **CLAUDE.md:** the "second session NOT cleaned up" item can be closed after Phase 0 confirms the folders are gone and you have revoked the old token.
