# Voice test runbook for nst-n7, 2026-12-08 (YOU run these; Claude never connects to n7)
Goal: hear whether Qwen3-TTS (Apache-2.0) gives the Room 12 characters expressive, consistent voices, instead of the flat Kokoro placeholders. Qwen3-TTS-12Hz-1.7B-VoiceDesign designs a voice from a description and takes emotion instructions; the 1.7B-Base model re-speaks lines in a reference clip of that designed voice.
**Status: UNTESTED.** Everything below comes from the official README and model cards read on 2026-12-08 (github.com/QwenLM/Qwen3-TTS). Not stated by the authors: torch/CUDA versions, VRAM, speed, Apple Silicon support, a recommended reference-clip length, and whether the Base model follows emotion instructions. The import path (`qwen_tts`) and the `sdpa` option are our assumptions. Nothing here runs on the Mac (8 GB RAM).
Everything lives in NEW folders `~/gen3-work`, `~/gen3-cache`, `~/gen3-venv`. Paste the output of each phase back to Claude. n7 is shared: ask the admins for GPU time first, and do not start if someone else's job is on the GPU.
Designed voices only. Never use a real person's recording as a reference.

## Phase 0: look first (read-only)
    hostname; whoami; date
    nvidia-smi
    free -g
    df -h ~
    python3 --version
    ls -la ~
    du -sh ~/gen-work ~/gen-cache ~/gen-venv ~/gen2-work ~/gen2-cache ~/gen2-venv 2>/dev/null
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep
Check: GPU idle (nobody else's job in `nvidia-smi`), at least 30 GB free (two models about 9 GB, a venv about 6 GB, a small Python). If the old `gen-*` or `gen2-*` folders show up (CLAUDE.md lists the second session as not cleaned up), tell Claude before downloading: Phases 1 and 7 of `GPU_RUNBOOK.md` clean them.

## Phase 1: setup (about 10 min; all inside gen3-*)
    mkdir -p ~/gen3-work/tmp ~/gen3-cache
    chmod 700 ~/gen3-work ~/gen3-cache
    export HF_HOME=~/gen3-cache UV_CACHE_DIR=~/gen3-cache/uv UV_PYTHON_INSTALL_DIR=~/gen3-work/pythons TMPDIR=~/gen3-work/tmp
    python3 -m venv ~/gen3-work/bootstrap
    ~/gen3-work/bootstrap/bin/pip install --no-cache-dir uv
    ~/gen3-work/bootstrap/bin/uv venv --python 3.12 ~/gen3-venv
    source ~/gen3-venv/bin/activate
    uv pip install torch --index-url https://download.pytorch.org/whl/cu130
    uv pip install qwen-tts soundfile numpy
    python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
    python -c "import qwen_tts; print('qwen_tts import ok')"
    uv pip list | grep -i -E "^(torch|transformers|accelerate|qwen)"
Why these steps: n7's system Python is 3.14 and the authors install with Python 3.12, so `uv venv --python 3.12` fetches a small CPython 3.12 into `~/gen3-work/pythons`. cu130 is the torch build that worked on this Blackwell card on 2026-11-13 (torch 2.14.1+cu130); the authors do not state a torch version. `qwen-tts` pins `transformers==4.57.3` and `accelerate==1.12.0`. **After the install, check that torch still shows a `+cu130` build and `True`**; if `qwen-tts` replaced it, re-run `uv pip install --reinstall torch --index-url https://download.pytorch.org/whl/cu130`. We skip flash-attn (it compiles for a long time and needs a lot of RAM on a shared machine).
After any disconnect: re-run the `export` and `source` lines.
Paste the three check outputs. If `import qwen_tts` fails, run `pip show qwen-tts` and paste it: the import path is our assumption.

## Phase 2: copy the test files (run on the Mac)
    cd /Users/newtonuser/testapp
    .venv/bin/python -m studio.voice_pack episodes/room-12/e01 episodes/room-12/e02 episodes/room-12/e03
    scp -J <jump> out/voice_test/voice_pack.json scripts/voice_test_qwen3.py <you>@n7:~/gen3-work/
(51 lines from episodes 1-3 and the four character voice descriptions. Re-run the first command if the scripts change.)

## Phase 3: smoke test (4 lines; the first run downloads about 9 GB of models)
On n7 (after the Phase 1 `export` and `source` lines):
    cd ~/gen3-work
    nvidia-smi                      # nobody else on the GPU
    nohup python voice_test_qwen3.py --pack voice_pack.json --mode both --limit 4 > smoke.log 2>&1 &
    tail -f smoke.log               # Ctrl-C stops watching; the job keeps running
    ls -l ~/gen3-cache/hub/*/blobs/*.incomplete     # download progress
Expected: one reference clip per speaker, then 4 lines in `design` mode and 4 in `clone` mode, each with its length against the time budget, then peak VRAM. If a model asks for a Hugging Face token, the repo is gated: stop and tell Claude (do not paste a token into the chat). If it fails, paste the last 40 lines of `smoke.log`. Known upstream issues (titles only, not read): echo or noise at the start of clips (#119, #219, #386), the voice-clone output echoing the end of the reference (#341), a hang on mixed-script input (#318).
Copy `voice_out/` back (Phase 5) and listen to the smoke test before the full run.

## Phase 4: full run (51 lines x 2 modes)
    nohup python voice_test_qwen3.py --pack voice_pack.json --mode both > full.log 2>&1 &
Time is unknown: take the seconds per line from the smoke test and multiply by about 100. Do not run other GPU jobs at the same time. The script skips files that already exist, so a re-run resumes.

## Phase 5: copy results back and check the timing (run on the Mac)
    cd /Users/newtonuser/testapp
    scp -J <jump> -r <you>@n7:~/gen3-work/voice_out ./out/voice_test/gen3_out
    .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json out/voice_test/gen3_out/design
    .venv/bin/python -m studio.voice_pack --check out/voice_test/voice_pack.json out/voice_test/gen3_out/clone
`--check` lists lines whose real spoken length is longer than their shot allows. Expressive delivery is slower than Kokoro, so expect some overruns: those lines need a shorter line, a faster delivery, or a longer shot (up to 5.06 s). Also note from `timing.json`: seconds per line and peak VRAM, and paste both back.

## Phase 6: listen and rank (you; Claude cannot hear audio)
Files: `out/voice_test/gen3_out/{design,clone}/<id>.wav`, and the reference clips in `ref/`. Start with these ten:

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

## Phase 7: clean up (same session, when done)
    deactivate; unset HF_HOME UV_CACHE_DIR UV_PYTHON_INSTALL_DIR TMPDIR
    ps -u $USER -o pid,etime,cmd | grep -i python | grep -v grep   # nothing of yours running
    du -sh ~/gen3-work ~/gen3-cache ~/gen3-venv
    chmod -R u+w ~/gen3-work ~/gen3-cache
    rm -r ~/gen3-work ~/gen3-cache ~/gen3-venv
    ls ~
Keep the Mac copy of `voice_out` first. No Hugging Face token was used, so there is nothing to revoke.

## What happens next
If a mode wins: Claude rebuilds the animatics with those voices (`animatic_v2`) so you judge the pacing on real delivery, fixes the overruns in the scripts, and records the chosen engine in the bible (`voice.engine`). The studio `voices` stage then takes its inputs from the same voice pack. The animatic gate (G3) is only approved after that rebuild.
