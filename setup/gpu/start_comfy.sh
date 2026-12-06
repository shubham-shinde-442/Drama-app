#!/usr/bin/env bash
# Start ComfyUI headless on this GPU machine, in the background, bound to 127.0.0.1 only
# (other users of the shared machine cannot reach it; the Mac reaches it through an SSH tunnel).
#     bash ~/studio/repo/setup/gpu/start_comfy.sh            # start (no-op if already running)
#     bash ~/studio/repo/setup/gpu/start_comfy.sh stop       # stop it
#     bash ~/studio/repo/setup/gpu/start_comfy.sh status
# Extra ComfyUI flags: COMFY_ARGS="--reserve-vram 2" bash start_comfy.sh
# ComfyUI's README advises running with no performance flags by default, so none are set here.
set -euo pipefail
S="$HOME/studio"; V="$HOME/studio-venv"; C="$HOME/studio-cache"
PORT="${COMFY_PORT:-8188}"
PIDF="$S/logs/comfy.pid"; LOG="$S/logs/comfy.log"
mkdir -p "$S/logs" "$S/io/input" "$S/io/output"

running() { [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; }

case "${1:-start}" in
  stop)
    if running; then kill "$(cat "$PIDF")"; echo "stopped"; else echo "not running"; fi
    rm -f "$PIDF"; exit 0 ;;
  status)
    if running; then echo "running, pid $(cat "$PIDF"), port $PORT"; tail -3 "$LOG"; else echo "not running"; fi
    exit 0 ;;
  start) ;;
  *) echo "usage: $0 [start|stop|status]"; exit 2 ;;
esac

if running; then echo "already running (pid $(cat "$PIDF")) on 127.0.0.1:$PORT"; exit 0; fi
[ -x "$V/bin/python" ] || { echo "run setup_node.sh first"; exit 1; }

export HF_HOME="$C/hf" HF_HUB_DISABLE_TELEMETRY=1
export PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True"   # needed for 704x1280 Wan clips in Phase 0

cd "$S/ComfyUI"
# shellcheck disable=SC2086
nohup "$V/bin/python" main.py --listen 127.0.0.1 --port "$PORT" --disable-auto-launch --offline \
  --input-directory "$S/io/input" --output-directory "$S/io/output" ${COMFY_ARGS:-} >>"$LOG" 2>&1 &
echo $! >"$PIDF"
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$PORT/system_stats" >/dev/null 2>&1; then
    echo "ComfyUI is up on 127.0.0.1:$PORT (pid $(cat "$PIDF")), log: $LOG"; exit 0
  fi
  running || { echo "ComfyUI exited; last log lines:"; tail -30 "$LOG"; exit 1; }
  sleep 2
done
echo "ComfyUI not answering after 120 s; check $LOG"; exit 1
