#!/usr/bin/env bash
# Remove everything the studio created on this GPU machine. Run ON the GPU machine (or: setup/gpu/n7.sh cleanup from the Mac).
#     bash ~/studio/repo/setup/gpu/cleanup.sh                  # lists what would be removed, asks first
#     bash ~/studio/repo/setup/gpu/cleanup.sh --yes            # no question (the Mac wrapper asks you instead)
#     bash ~/studio/repo/setup/gpu/cleanup.sh --keep-models    # delete everything EXCEPT the big model files (~/studio-cache/models_keep);
#                                                              # a later setup/models_video.sh moves them back instantly
#     bash ~/studio/repo/setup/gpu/cleanup.sh --keep-cache     # also keep ~/studio-cache (Hugging Face cache = voice models, uv cache)
# Removes ONLY ~/studio (code, ComfyUI, voice venv, logs, outputs), ~/studio-venv and ~/studio-cache. The small uv programs in
# ~/.local/bin are kept. It never touches ~/gen-* or ~/gen2-* (older sessions): those are listed for the owner only.
# Copy anything you need back to the Mac FIRST (setup/gpu/sync.sh pull ..., setup/gpu/n7.sh pull).
set -euo pipefail
KEEP_CACHE=0; KEEP_MODELS=0; YES=0
for a in "$@"; do case "$a" in
  --keep-cache) KEEP_CACHE=1;; --keep-models) KEEP_MODELS=1; KEEP_CACHE=1;; --yes) YES=1;;
  *) echo "usage: $0 [--yes] [--keep-models] [--keep-cache]"; exit 2;; esac; done
S="$HOME/studio"; C="$HOME/studio-cache"

# Stop ComfyUI if it is ours and running.
PIDF="$S/logs/comfy.pid"
if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then
  kill "$(cat "$PIDF")" && echo "stopped ComfyUI (pid $(cat "$PIDF"))"; sleep 2
fi
pgrep -u "$(id -u)" -fa "studio-venv/bin/python|voice-venv/bin/python|studio/python" && { echo "studio python processes still running; stop them first"; exit 1; } || true

targets=()
for t in "$S" "$HOME/studio-venv" "$C"; do
  [ "$t" = "$C" ] && [ "$KEEP_CACHE" = 1 ] && continue
  [ -e "$t" ] && targets+=("$t")
done
if [ ${#targets[@]} -eq 0 ] && [ "$KEEP_MODELS" = 0 ]; then echo "nothing to remove"; else
  du -sh "${targets[@]}" 2>/dev/null || true
  [ "$KEEP_MODELS" = 1 ] && echo "model files (> 50 MB) in $S/ComfyUI/models will be kept in $C/models_keep"
  if [ "$YES" = 1 ]; then ans=yes; else read -r -p "Delete the folders above? Type yes: " ans; fi
  if [ "$ans" = "yes" ]; then
    if [ "$KEEP_MODELS" = 1 ] && [ -d "$S/ComfyUI/models" ]; then
      mkdir -p "$C/models_keep"
      while IFS= read -r f; do
        rel="${f#"$S"/ComfyUI/models/}"; mkdir -p "$C/models_keep/$(dirname "$rel")"
        mv "$f" "$C/models_keep/$rel" && echo "kept $rel"
      done < <(find "$S/ComfyUI/models" -type f -name '*.safetensors' -size +50M)
    fi
    for t in "${targets[@]}"; do
      case "$t" in "$HOME"/studio|"$HOME"/studio-venv|"$HOME"/studio-cache) ;; *) echo "refusing $t"; exit 1 ;; esac
      chmod -R u+w "$t" 2>/dev/null || true   # HF cache files can be read-only
      rm -rf -- "$t"; echo "removed $t"
    done
  else echo "cancelled"; fi
fi

echo; echo "Not touched (owner's cleanup item from older sessions, check before deleting):"
ls -d "$HOME"/gen-* "$HOME"/gen2-* 2>/dev/null | while read -r d; do du -sh "$d" 2>/dev/null; done || true
echo "Free disk now:"; df -h "$HOME" | tail -1
echo "Reminder: revoke the Hugging Face token at https://huggingface.co/settings/tokens if one was ever created."
