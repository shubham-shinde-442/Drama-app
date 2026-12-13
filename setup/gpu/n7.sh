#!/usr/bin/env bash
# One-command driver for the GPU machine (default nst-n7), run ON THE MAC from anywhere in the repo.
# It replaces copy-pasting commands: it checks the shared GPU is free, syncs the code, starts the job on
# the machine, waits, and copies the results back. It only touches ~/studio on the GPU machine.
#
#   setup/gpu/n7.sh keys              # ONE TIME: install your Mac's SSH key so no password is needed afterwards
#   setup/gpu/n7.sh status            # is the GPU free? who is using it? disk and RAM
#   setup/gpu/n7.sh usage             # disk we use (per folder), GPU time our stages recorded, what is left on the machine
#   setup/gpu/n7.sh setup             # bring-up on a clean machine (or after cleanup): code, Python 3.12, PyTorch, ComfyUI, voice venv
#   setup/gpu/n7.sh cleanup [--keep-models]   # copy results to the Mac, then DELETE everything we put on n7 (asks first)
#   setup/gpu/n7.sh voices            # voice test, all Room 12 lines: check GPU, sync, run, wait, pull, check
#   setup/gpu/n7.sh voices --wait     # same, but wait (up to 3 h) for someone else's job to leave the GPU
#   setup/gpu/n7.sh videotest         # keyframes (Z-Image) + Wan 2.2 clips for 3 test shots; downloads ~58 GB the first time
#   setup/gpu/n7.sh identitytest      # casting portraits -> same-face keyframes (Qwen-Image-Edit) -> clips -> 1080x1920 upscale (SeedVR2)
#   setup/gpu/n7.sh s2vtest           # Wan 2.2 speech-to-video on 2 talking shots (SHOTS=s01,s03): does the mouth follow the voice? downloads ~17 GB
#   setup/gpu/n7.sh logs              # last lines of the newest job log
#   setup/gpu/n7.sh pull              # copy the voice results back and check them
#   setup/gpu/n7.sh exec 'command'    # run any one command on the machine
#
# Env: NODE (default n7), GPU_USER (default: User of the jump host in ~/.ssh/config), JUMP (nst-cluster),
#      MODE (clone|design|both, default clone), ARGS (extra args for the voice script, e.g. "--lines e01_s01_0"),
#      MAX_USED_MIB (GPU counts as free below this, default 9000; the video test needs 3000), FORCE=1 (start anyway),
#      DRY=1 (print, do nothing). videotest: EP (episodes/room-12/e01), SHOTS (s01,s11,s20), VARIANTS (3), VPATHS (lora4,nolora).
#      identitytest: EP, SHOTS (s01,s02,s11), VARIANTS (2), MPATHS (auto: nolora for emotion shots, lora4 otherwise; or lora4,nolora to compare).
# Passwords are never stored: with keys installed there is no prompt; without them you type the password
# once and the connection is reused for 30 minutes.
set -euo pipefail
cd "$(dirname "$0")/../.."

JUMP="${JUMP:-nst-cluster}"
NODE="${NODE:-n7}"
GPU_USER="${GPU_USER:-$(ssh -G "$JUMP" 2>/dev/null | awk '/^user /{print $2; exit}')}"
GPU_USER="${GPU_USER:-$USER}"
R="$GPU_USER@${NODE_PREFIX-nst-}$NODE"
MODE="${MODE:-clone}"
ARGS="${ARGS:-}"
MAX_USED_MIB="${MAX_USED_MIB:-9000}"
SSH_OPTS="${SSH_OPTS:--o ControlMaster=auto -o ControlPath=$HOME/.ssh/cm-gpu-%C -o ControlPersist=30m -o ServerAliveInterval=30}"
export SSH_OPTS GPU_USER JUMP
VDIR="studio/voice_test"                        # relative to the remote home
OUT="out/voice_test"
PY=".venv/bin/python"

run() { if [ "${DRY:-0}" = "1" ]; then printf 'DRY:'; printf ' %q' "$@"; echo; else "$@"; fi; }
# shellcheck disable=SC2086
remote() { run ssh -J "$JUMP" $SSH_OPTS "$R" "$@"; }
say() { printf '\n== %s\n' "$*"; }

gpu_used_mib() { remote 'nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits' | tr -d ' \r' | head -1; }

cmd_status() {
  say "$R"
  remote 'hostname; nvidia-smi --query-gpu=name,memory.used,memory.total,utilization.gpu --format=csv,noheader
          echo "GPU processes (owner, running time, memory):"
          nvidia-smi --query-compute-apps=pid,used_memory --format=csv,noheader | while IFS=, read -r pid mem; do
            printf "  %s %s %s\n" "$(ps -o user= -p "${pid// /}" 2>/dev/null)" "$(ps -o etime= -p "${pid// /}" 2>/dev/null)" "$mem"; done
          df -h ~ | tail -1; free -g | sed -n 2p'
}

need_setup() {
  [ "${DRY:-0}" = "1" ] && return 0
  [ "$(remote '[ -x ~/studio-venv/bin/python ] && [ -x ~/studio/voice-venv/bin/python ] && echo yes || echo no' | tail -1)" = "yes" ] \
    || { echo "The studio environment is not on $R (never set up, or removed by cleanup). Run: setup/gpu/n7.sh setup"; exit 5; }
}

cmd_usage() {
  if [ "${DRY:-0}" != "1" ] && [ "$(remote '[ -f ~/studio/repo/studio/usage.py ] && echo yes || echo no' | tail -1)" != "yes" ]; then
    echo "(copying the newest code first, so the GPU-time report is there)"; run setup/gpu/sync.sh code "$NODE"
  fi
  say "$R: disk we use"
  remote 'df -h ~ | tail -1
          echo "-- our top-level folders"; du -sh ~/studio ~/studio-venv ~/studio-cache 2>/dev/null
          echo "-- inside ~/studio"; du -sh ~/studio/ComfyUI/models ~/studio/voice-venv ~/studio/python ~/studio/ComfyUI ~/studio/repo ~/studio/io ~/studio/voice_test 2>/dev/null
          echo "-- ComfyUI model folders"; du -sh ~/studio/ComfyUI/models/* 2>/dev/null
          echo "-- inside ~/studio-cache"; du -sh ~/studio-cache/hf ~/studio-cache/uv ~/studio-cache/dl ~/studio-cache/models_keep 2>/dev/null
          echo "-- older sessions (not ours to delete)"; du -sh ~/gen-* ~/gen2-* 2>/dev/null
          echo "-- GPU now"; nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv,noheader
          echo "-- GPU time our stages recorded"; cd ~/studio/repo 2>/dev/null && python3 -m studio.usage . --voice ~/studio/voice_test/voice_out 2>/dev/null || echo "(nothing recorded)"'
}

cmd_setup() {
  say "1/3 Copy the code"
  run setup/gpu/sync.sh code "$NODE"
  say "2/3 Base install: uv, Python 3.12, PyTorch cu130, ComfyUI (about 10-20 min; background)"
  remote "mkdir -p ~/studio/logs && nohup bash ~/studio/repo/setup/gpu/setup_node.sh > ~/studio/setup.log 2>&1 < /dev/null & echo started"
  if [ "${DRY:-0}" != "1" ]; then
    sleep 10
    while [ "$(job_running_pat '[s]etup_node.sh')" != "no" ]; do echo "$(date +%H:%M) installing ($(remote 'du -sh ~/studio-venv 2>/dev/null | cut -f1' | tail -1) in the venv)"; sleep 30; done
    remote "tail -4 ~/studio/setup.log"
    [ "$(remote 'tail -1 ~/studio/setup.log' | tail -1 | cut -c1-5)" = "Done." ] || { echo "base install did not finish: setup/gpu/n7.sh exec 'tail -40 ~/studio/setup.log'"; exit 4; }
  fi
  say "3/3 Voice environment (separate venv, about 5-10 min; the voice models download on the first voice run)"
  remote "nohup bash ~/studio/repo/setup/gpu/voice_setup.sh > ~/studio/voice_setup.log 2>&1 < /dev/null & echo started"
  if [ "${DRY:-0}" != "1" ]; then
    sleep 10
    while [ "$(job_running_pat '[v]oice_setup.sh')" != "no" ]; do echo "$(date +%H:%M) installing"; sleep 20; done
    remote "tail -8 ~/studio/voice_setup.log"
    [ "$(remote 'tail -1 ~/studio/voice_setup.log' | tail -1)" = "VOICE SETUP DONE" ] || { echo "voice setup did not finish: setup/gpu/n7.sh exec 'tail -40 ~/studio/voice_setup.log'"; exit 4; }
  fi
  echo "Ready. Next: setup/gpu/n7.sh voices | videotest | identitytest   (models download on first use)."
}

cmd_cleanup() {
  KEEP=""; for a in "$@"; do [ "$a" = "--keep-models" ] && KEEP="--keep-models"; done
  say "1/4 What is on $R now"
  cmd_usage
  say "2/4 Copy everything worth keeping to the Mac (episodes: ${EPS:-episodes/room-12/e01}; the voice test files)"
  for e in ${EPS:-episodes/room-12/e01}; do run setup/gpu/sync.sh pull "$NODE" "$e" || echo "(nothing to pull for $e)"; done
  pull_voice_files || echo "(no voice results to pull)"
  say "3/4 Confirm"
  echo "This DELETES ~/studio, ~/studio-venv and ~/studio-cache on $R${KEEP:+ except the big model files (kept in ~/studio-cache/models_keep)}."
  echo "Not touched: older ~/gen-* and ~/gen2-* folders. Results are already copied to this Mac (check the lines above)."
  if [ "${DRY:-0}" != "1" ] && [ "${YES:-0}" != "1" ]; then
    read -r -p "Type yes to delete: " ans; [ "$ans" = "yes" ] || { echo "cancelled, nothing deleted"; return 0; }
  fi
  say "4/4 Delete"
  remote "bash ~/studio/repo/setup/gpu/cleanup.sh --yes $KEEP"
  remote 'ls ~; df -h ~ | tail -1'
  echo "Wiped. To load things again later: setup/gpu/n7.sh setup, then voices | videotest | identitytest."
}

cmd_keys() {
  say "Installing your Mac's SSH key (you type the password a few times, once)"
  [ -f "$HOME/.ssh/id_ed25519.pub" ] || { echo "no ~/.ssh/id_ed25519.pub: run ssh-keygen -t ed25519 first"; exit 1; }
  run ssh-copy-id -i "$HOME/.ssh/id_ed25519.pub" "$JUMP"
  run ssh-copy-id -i "$HOME/.ssh/id_ed25519.pub" -o "ProxyJump=$JUMP" "$R"
  echo "Done. Test: setup/gpu/n7.sh status   (no password should be asked)."
  echo "To undo, remove the line for this key from ~/.ssh/authorized_keys on both machines."
}

ensure_free_gpu() {
  local wait_s=0
  while :; do
    used="$(gpu_used_mib)"
    [ "${DRY:-0}" = "1" ] && return 0
    if [ "${used:-99999}" -lt "$MAX_USED_MIB" ]; then echo "GPU free enough (${used} MiB used)"; return 0; fi
    [ "${FORCE:-0}" = "1" ] && { echo "GPU busy (${used} MiB used) but FORCE=1: starting anyway"; return 0; }
    if [ "${WAIT:-0}" != "1" ]; then
      echo "GPU is busy (${used} MiB used, limit ${MAX_USED_MIB}). Someone else's job is running; not starting."
      echo "Run 'setup/gpu/n7.sh status', or use '--wait' to wait for it to finish."
      exit 3
    fi
    [ "$wait_s" -ge 10800 ] && { echo "still busy after 3 h; giving up"; exit 3; }
    echo "$(date +%H:%M) GPU busy (${used} MiB); checking again in 2 min"; sleep 120; wait_s=$((wait_s + 120))
  done
}

# yes / no / unknown: an empty reply (dropped connection) is "unknown", never "finished": the loops below keep waiting on anything but "no"
job_running() { local r; r="$(remote 'pgrep -u "$USER" -f "[v]oice_test_qwen3" >/dev/null && echo yes || echo no' | tail -1)"; echo "${r:-unknown}"; }

pull_voice_files() {
  mkdir -p "$OUT"
  # shellcheck disable=SC2086
  run rsync -a --partial -e "ssh -J $JUMP $SSH_OPTS" "$R:~/$VDIR/voice_out/" "$OUT/gen_out/"
}

cmd_pull() {
  say "Copy results back"
  pull_voice_files
  for m in design clone; do
    [ -d "$OUT/gen_out/$m" ] || continue
    say "timing check: $m"
    "$PY" -m studio.voice_pack --check "$OUT/voice_pack.json" "$OUT/gen_out/$m" || true
  done
  [ -d "$OUT/gen_out/clone" ] && { say "shot lengths that would fit the clone voices (dry run)"; "$PY" -m studio.voice_pack --fit "$OUT/voice_pack.json" "$OUT/gen_out/clone" || true; }
  echo "Listen in $OUT/gen_out/ ; tell Claude what you hear."
}

cmd_voices() {
  # environment must exist (setup/gpu/n7.sh setup)
  for a in "$@"; do [ "$a" = "--wait" ] && WAIT=1; done
  export WAIT="${WAIT:-0}"
  need_setup
  say "1/6 Build the voice pack from the scripted episodes"
  eps=(episodes/room-12/e*/)
  run "$PY" -m studio.voice_pack "${eps[@]%/}" --out "$OUT/voice_pack.json"
  say "2/6 Is the GPU free?"
  ensure_free_gpu
  say "3/6 Copy code and voice files"
  run setup/gpu/sync.sh code "$NODE"
  remote "mkdir -p ~/$VDIR && chmod 700 ~/studio"
  # shellcheck disable=SC2086
  run rsync -a -e "ssh -J $JUMP $SSH_OPTS" "$OUT/voice_pack.json" scripts/voice_test_qwen3.py "$R:~/$VDIR/"
  say "4/6 Start the job on $R (keeps running if this window closes)"
  remote "cd ~/$VDIR && source ~/studio/voice_env.sh && nohup ~/studio/voice-venv/bin/python voice_test_qwen3.py --pack voice_pack.json --mode $MODE $ARGS > run_\$(date +%Y%m%d_%H%M%S).log 2>&1 < /dev/null & echo started"
  [ "${DRY:-0}" = "1" ] && { echo "DRY run: stopping here."; return 0; }
  say "5/6 Wait for it"
  sleep 20
  while [ "$(job_running)" != "no" ]; do
    n="$(remote "ls ~/$VDIR/voice_out/$([ "$MODE" = both ] && echo clone || echo "$MODE") 2>/dev/null | wc -l" | tail -1)"
    echo "$(date +%H:%M) running, $n clips so far"; sleep 30
  done
  remote "cd ~/$VDIR && tail -5 \$(ls -t run_*.log | head -1)"
  say "6/6 Results"
  cmd_pull
}

job_running_pat() { local r; r="$(remote "pgrep -u \"\$USER\" -f \"$1\" >/dev/null && echo yes || echo no" | tail -1)"; echo "${r:-unknown}"; }

cmd_videotest() {
  # environment must exist (setup/gpu/n7.sh setup)
  for a in "$@"; do [ "$a" = "--wait" ] && WAIT=1; done
  export WAIT="${WAIT:-0}"
  EP="${EP:-episodes/room-12/e01}"; SHOTS="${SHOTS:-s01,s11,s20}"; VARIANTS="${VARIANTS:-3}"; VPATHS="${VPATHS:-lora4,nolora}"
  RW="~/studio/repo/$EP/work"
  need_setup
  say "1/8 Is the GPU free? (the video models need about 22 GB)"
  MAX_USED_MIB="${MAX_USED_MIB_VIDEO:-3000}"; ensure_free_gpu
  say "2/8 Copy code and the episode"
  run setup/gpu/sync.sh code "$NODE"
  run setup/gpu/sync.sh push "$NODE" "$EP"
  say "3/8 Models (about 58 GB the first time; a stopped download resumes)"
  remote "mkdir -p ~/studio/logs && nohup bash ~/studio/repo/setup/gpu/models_video.sh all > ~/studio/logs/models_video.log 2>&1 < /dev/null & echo started"
  if [ "${DRY:-0}" != "1" ]; then
    sleep 10
    while [ "$(job_running_pat '[m]odels_video.sh')" != "no" ]; do
      echo "$(date +%H:%M) downloading: $(remote 'du -sh ~/studio/ComfyUI/models 2>/dev/null | cut -f1' | tail -1) in ComfyUI/models"; sleep 60
    done
    remote "tail -3 ~/studio/logs/models_video.log"
    [ "$(remote 'tail -1 ~/studio/logs/models_video.log' | tail -1)" = "Done." ] || { echo "model download did not finish: run 'setup/gpu/n7.sh exec \"tail -30 ~/studio/logs/models_video.log\"' and tell Claude"; exit 4; }
  fi
  say "4/8 Start ComfyUI (it is stopped again at the end, so the GPU is not held)"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh"
  trap 'remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true' EXIT
  say "5/8 Run keyframes, then clips (background; keeps running if this window closes)"
  remote "cd ~/studio/repo && nohup bash -c '~/studio-venv/bin/python -m studio.stages.keyframes --episode $EP --shots $SHOTS --variants $VARIANTS && ~/studio-venv/bin/python -m studio.stages.motion --episode $EP --shots $SHOTS --paths $VPATHS --kinds silent,talk --auto-pick' > ~/studio/logs/videotest.log 2>&1 < /dev/null & echo started"
  [ "${DRY:-0}" = "1" ] && { echo "DRY run: stopping here."; return 0; }
  say "6/8 Wait"
  sleep 20
  while [ "$(job_running_pat '[s]tudio.stages')" != "no" ]; do
    echo "$(date +%H:%M) running: $(remote "ls $RW/keyframes/*.png 2>/dev/null | wc -l; ls $RW/motion/*.mp4 2>/dev/null | wc -l" | tr '\n' ' ') (keyframes, clips so far)"; sleep 30
  done
  remote "tail -15 ~/studio/logs/videotest.log"
  say "7/8 Stop ComfyUI"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true
  trap - EXIT
  say "8/8 Copy results back and build the review page"
  run setup/gpu/sync.sh pull "$NODE" "$EP"
  "$PY" -m studio.review_sheet "$EP"
  echo "Open it:  open $EP/review/index.html   (judge skin, motion and faces; tell Claude what you see)"
}

cmd_s2vtest() {
  # Wan 2.2 speech-to-video on talking shots: the mouth follows the voice. Needs the identity keyframes already on the Mac (work/keyframes/sNN_qe_v1.png).
  for a in "$@"; do [ "$a" = "--wait" ] && WAIT=1; done
  export WAIT="${WAIT:-0}"
  EP="${EP:-episodes/room-12/e01}"; SHOTS="${SHOTS:-s01,s03}"; VOICES="${VOICES_DIR:-out/voice_test/gen_out/clone}"; FRAMES="${FRAMES:---frame s01=440,490,300 --frame s03=428,410,300}"
  RW="~/studio/repo/$EP/work"
  need_setup
  say "1/7 Build the voice audio for the shots on the Mac (one 4.8 s chunk each)"
  run "$PY" -m studio.stages.talk --episode "$EP" --shots "$SHOTS" --prep --voices-dir "$VOICES" $FRAMES
  say "2/7 Is the GPU free? (about 24 GB needed)"
  MAX_USED_MIB="${MAX_USED_MIB_VIDEO:-3000}"; ensure_free_gpu
  say "3/7 Copy code and the episode"
  run setup/gpu/sync.sh code "$NODE"
  run setup/gpu/sync.sh push "$NODE" "$EP"
  say "4/7 Models: Wan 2.2 S2V fp8 (16.4 GB) + wav2vec2 audio encoder (0.6 GB); the script checks free disk first"
  remote "mkdir -p ~/studio/logs && nohup bash ~/studio/repo/setup/gpu/models_video.sh s2v > ~/studio/logs/models_s2v.log 2>&1 < /dev/null & echo started"
  if [ "${DRY:-0}" != "1" ]; then
    sleep 10
    while [ "$(job_running_pat '[m]odels_video.sh')" != "no" ]; do
      echo "$(date +%H:%M) downloading: $(remote 'du -sh ~/studio/ComfyUI/models 2>/dev/null | cut -f1' | tail -1) in ComfyUI/models"; sleep 60
    done
    remote "tail -4 ~/studio/logs/models_s2v.log"
    [ "$(remote 'tail -1 ~/studio/logs/models_s2v.log' | tail -1)" = "Done." ] || { echo "model download did not finish: run 'setup/gpu/n7.sh exec \"tail -30 ~/studio/logs/models_s2v.log\"' and tell Claude"; exit 4; }
  fi
  say "5/7 Start ComfyUI (stopped again at the end) and run the talk stage"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh"
  trap 'remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true' EXIT
  PYR="~/studio-venv/bin/python -m studio.stages"
  remote "cd ~/studio/repo && nohup bash -c '$PYR.talk --episode $EP --shots $SHOTS --auto-pick' > ~/studio/logs/s2vtest.log 2>&1 < /dev/null & echo started"
  [ "${DRY:-0}" = "1" ] && { echo "DRY run: stopping here."; return 0; }
  say "6/7 Wait"
  sleep 20
  while [ "$(job_running_pat '[s]tudio.stages')" != "no" ]; do
    echo "$(date +%H:%M) running: $(remote "ls $RW/talk/*.mp4 2>/dev/null | wc -l" | tr '\n' ' ') clip(s) done so far"; sleep 30
  done
  remote "tail -15 ~/studio/logs/s2vtest.log"
  say "7/7 Stop ComfyUI and copy results back"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true
  trap - EXIT
  run setup/gpu/sync.sh pull "$NODE" "$EP"
  echo "Done. Look at:  open $EP/work/talk/   (do the lips follow the words? is it the same person? is the skin clean?)  Tell Claude what you see."
}

cmd_identitytest() {
  # environment must exist (setup/gpu/n7.sh setup)
  for a in "$@"; do [ "$a" = "--wait" ] && WAIT=1; done
  export WAIT="${WAIT:-0}"
  EP="${EP:-episodes/room-12/e01}"; SHOTS="${SHOTS:-s01,s02,s11}"; VARIANTS="${VARIANTS:-2}"
  RW="~/studio/repo/$EP/work"
  need_setup
  say "1/8 Is the GPU free? (about 22 GB needed)"
  MAX_USED_MIB="${MAX_USED_MIB_VIDEO:-3000}"; ensure_free_gpu
  say "2/8 Copy code and the episode"
  run setup/gpu/sync.sh code "$NODE"
  run setup/gpu/sync.sh push "$NODE" "$EP"
  say "3/8 Models (Z-Image + Wan already there after the video test; Qwen-Image-Edit + SeedVR2 about 35 GB more)"
  remote "mkdir -p ~/studio/logs && nohup bash -c 'bash ~/studio/repo/setup/gpu/models_video.sh all && bash ~/studio/repo/setup/gpu/models_video.sh identity' > ~/studio/logs/models_identity.log 2>&1 < /dev/null & echo started"
  if [ "${DRY:-0}" != "1" ]; then
    sleep 10
    while [ "$(job_running_pat '[m]odels_video.sh')" != "no" ]; do
      echo "$(date +%H:%M) downloading: $(remote 'du -sh ~/studio/ComfyUI/models 2>/dev/null | cut -f1' | tail -1) in ComfyUI/models"; sleep 60
    done
    remote "tail -3 ~/studio/logs/models_identity.log"
    [ "$(remote 'tail -1 ~/studio/logs/models_identity.log' | tail -1)" = "Done." ] || { echo "model download did not finish: run 'setup/gpu/n7.sh exec \"tail -30 ~/studio/logs/models_identity.log\"' and tell Claude"; exit 4; }
  fi
  say "4/8 Start ComfyUI (stopped again at the end)"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh"
  trap 'remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true' EXIT
  say "5/8 Run the chain in the background: refs, keyframes (same face), clips (lora4), upscale"
  PYR="~/studio-venv/bin/python -m studio.stages"
  remote "cd ~/studio/repo && nohup bash -c '$PYR.refs --episode $EP --variants 4 && $PYR.keyframes --episode $EP --shots $SHOTS --variants $VARIANTS --engine qwenedit --auto-pick-refs && $PYR.motion --episode $EP --shots $SHOTS --paths ${MPATHS:-auto} --kinds silent,talk --auto-pick --keyframes qe && $PYR.upscale --episode $EP --shots $SHOTS --auto-pick latest' > ~/studio/logs/identitytest.log 2>&1 < /dev/null & echo started"
  [ "${DRY:-0}" = "1" ] && { echo "DRY run: stopping here."; return 0; }
  say "6/8 Wait"
  sleep 20
  while [ "$(job_running_pat '[s]tudio.stages')" != "no" ]; do
    echo "$(date +%H:%M) running: $(remote "ls $RW/refs/*.png 2>/dev/null | wc -l; ls $RW/keyframes/*_qe_*.png 2>/dev/null | wc -l; ls $RW/motion/*.mp4 2>/dev/null | wc -l; ls $RW/upscale/*.mp4 2>/dev/null | wc -l" | tr '\n' ' ') (portraits, keyframes, clips, upscaled so far)"; sleep 30
  done
  remote "tail -15 ~/studio/logs/identitytest.log"
  say "7/8 Stop ComfyUI"
  remote "bash ~/studio/repo/setup/gpu/start_comfy.sh stop" || true
  trap - EXIT
  say "8/8 Copy results back and build the review page"
  run setup/gpu/sync.sh pull "$NODE" "$EP"
  "$PY" -m studio.review_sheet "$EP"
  echo "Open it:  open $EP/review/index.html   (same face across shots? skin after upscaling? tell Claude what you see)"
}

case "${1:-}" in
  keys)   cmd_keys ;;
  status) cmd_status ;;
  usage)  cmd_usage ;;
  setup)  cmd_setup ;;
  cleanup) shift; cmd_cleanup "$@" ;;
  voices) shift; cmd_voices "$@" ;;
  videotest) shift; cmd_videotest "$@" ;;
  identitytest) shift; cmd_identitytest "$@" ;;
  s2vtest) shift; cmd_s2vtest "$@" ;;
  pull)   cmd_pull ;;
  logs)   remote "cd ~/$VDIR && tail -40 \$(ls -t run_*.log | head -1)" ;;
  exec)   shift; remote "$@" ;;
  *)      sed -n '2,27p' "$0"; exit 2 ;;
esac
