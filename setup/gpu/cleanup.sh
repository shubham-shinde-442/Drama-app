#!/usr/bin/env bash
# Remove everything the studio created on this GPU machine. Run ON the GPU machine.
#     bash ~/studio/repo/setup/gpu/cleanup.sh            # shows what would be removed, asks first
#     bash ~/studio/repo/setup/gpu/cleanup.sh --keep-cache   # keep downloaded models (~/studio-cache)
# Removes ONLY ~/studio, ~/studio-venv, ~/studio-cache (and the uv binaries it installed are kept,
# they are tiny; remove ~/.local/bin/uv ~/.local/bin/uvx by hand if wanted).
# It never touches ~/gen-* or ~/gen2-* (older sessions): those are listed for the owner only.
# Copy anything you need back to the Mac first (setup/gpu/sync.sh pull ...).
set -euo pipefail
KEEP_CACHE=0; [ "${1:-}" = "--keep-cache" ] && KEEP_CACHE=1

# Stop ComfyUI if it is ours and running.
PIDF="$HOME/studio/logs/comfy.pid"
if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then
  kill "$(cat "$PIDF")" && echo "stopped ComfyUI (pid $(cat "$PIDF"))"; sleep 2
fi
pgrep -u "$(id -u)" -fa "studio-venv/bin/python" && { echo "studio python processes still running; stop them first"; exit 1; } || true

targets=()
for t in "$HOME/studio" "$HOME/studio-venv" "$HOME/studio-cache"; do
  [ "$t" = "$HOME/studio-cache" ] && [ "$KEEP_CACHE" = 1 ] && continue
  [ -e "$t" ] && targets+=("$t")
done
if [ ${#targets[@]} -eq 0 ]; then echo "nothing to remove"; else
  du -sh "${targets[@]}" 2>/dev/null || true
  read -r -p "Delete the folders above? Type yes: " ans
  if [ "$ans" = "yes" ]; then
    for t in "${targets[@]}"; do
      case "$t" in "$HOME"/studio|"$HOME"/studio-venv|"$HOME"/studio-cache) ;; *) echo "refusing $t"; exit 1 ;; esac
      chmod -R u+w "$t" 2>/dev/null || true   # HF cache files can be read-only
      rm -rf -- "$t"; echo "removed $t"
    done
  else echo "cancelled"; fi
fi

echo; echo "Not touched (owner's cleanup item from older sessions, check before deleting):"
ls -d "$HOME"/gen-* "$HOME"/gen2-* 2>/dev/null | while read -r d; do du -sh "$d" 2>/dev/null; done || true
echo "Reminder: revoke the Hugging Face token at https://huggingface.co/settings/tokens if this was the last session."
