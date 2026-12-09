#!/usr/bin/env bash
# Copy studio code and episode files between the Mac and a GPU machine (n6 or n7), through the
# jump host nst-cluster. Run ON THE MAC from the repo root. You type the password when asked.
# n6 and n7 share no disk: to move n6 outputs to n7, pull from n6, then push to n7.
#
#   setup/gpu/sync.sh code   n6                               # studio/ + pipeline/ + setup/ -> ~/studio/repo
#   setup/gpu/sync.sh push   n6 episodes/room-12/ep01         # episode.json, picks, work/, series bible+refs
#   setup/gpu/sync.sh pull   n6 episodes/room-12/ep01 [stage] # work/<stage>/ (or all work/ + out/) -> Mac
#   setup/gpu/sync.sh tunnel n6                               # localhost:8186 -> ComfyUI on n6 (n7: 8187)
#
# Never deletes files on either side (no --delete). Re-running resumes (rsync --partial).
# Env: GPU_USER (default: the User of the jump host in ~/.ssh/config, else your Mac user name),
#      SSH_OPTS (extra ssh options), JUMP (default nst-cluster), NODE_PREFIX (default "nst-": n7 is reached as nst-n7), DRY=1 for a dry run.
set -euo pipefail
JUMP="${JUMP:-nst-cluster}"
GPU_USER="${GPU_USER:-$(ssh -G "$JUMP" 2>/dev/null | awk '/^user /{print $2; exit}')}"
GPU_USER="${GPU_USER:-$USER}"
SSH_OPTS="${SSH_OPTS:-}"            # e.g. a shared connection (setup/gpu/n7.sh sets this)
REMOTE_REPO="studio/repo"            # relative to the remote home folder

usage() { sed -n '2,13p' "$0"; exit 2; }
[ $# -ge 2 ] || usage
cmd="$1"; host="$2"
case "$host" in n6|n7) ;; *) echo "host must be n6 or n7"; exit 2 ;; esac
[ -d studio ] && [ -d setup/gpu ] || { echo "run from the repo root"; exit 2; }

RSYNC=(rsync -a --partial --human-readable --exclude '__pycache__/' --exclude '.DS_Store' \
       --exclude '*.part' --exclude '.*.tmp' -e "ssh -J $JUMP $SSH_OPTS")
[ "${DRY:-0}" = "1" ] && RSYNC+=(--dry-run --verbose)
R="$GPU_USER@${NODE_PREFIX-nst-}$host"

ep_check() {
  ep="${1%/}"
  case "$ep" in episodes/*/*) ;; *) echo "episode must look like episodes/<series>/<ep>"; exit 2 ;; esac
  series="$(basename "$(dirname "$ep")")"
}

case "$cmd" in
  code)
    ssh -J "$JUMP" $SSH_OPTS "$R" "mkdir -p ~/$REMOTE_REPO && chmod 700 ~/studio"
    "${RSYNC[@]}" --relative studio/ pipeline/ setup/ "$R:$REMOTE_REPO/" ;;
  push)
    [ $# -ge 3 ] || usage; ep_check "$3"
    [ -f "$ep/episode.json" ] || { echo "$ep/episode.json not found"; exit 2; }
    ssh -J "$JUMP" $SSH_OPTS "$R" "mkdir -p ~/$REMOTE_REPO/$ep ~/$REMOTE_REPO/series/$series"
    files=("$ep/")
    [ -d "series/$series" ] && files+=("series/$series/")
    "${RSYNC[@]}" --relative --exclude 'out/' "${files[@]}" "$R:$REMOTE_REPO/" ;;
  pull)
    [ $# -ge 3 ] || usage; ep_check "$3"; stage="${4:-}"
    if [ -n "$stage" ]; then
      mkdir -p "$ep/work/$stage"
      "${RSYNC[@]}" "$R:$REMOTE_REPO/$ep/work/$stage/" "$ep/work/$stage/"
    else
      mkdir -p "$ep/work" "$ep/out"
      "${RSYNC[@]}" "$R:$REMOTE_REPO/$ep/work/" "$ep/work/"
      "${RSYNC[@]}" "$R:$REMOTE_REPO/$ep/out/" "$ep/out/" 2>/dev/null || true
    fi ;;
  tunnel)
    port=8186; [ "$host" = n7 ] && port=8187
    echo "ComfyUI on $host -> http://127.0.0.1:$port (Ctrl-C to close). Use --host $host in studio.run."
    exec ssh -N -J "$JUMP" $SSH_OPTS -L "127.0.0.1:$port:127.0.0.1:${COMFY_PORT:-8188}" "$R" ;;
  *) usage ;;
esac
