#!/usr/bin/env bash
# Download the models for the keyframes (Z-Image-Turbo), motion (Wan 2.2 I2V-A14B, fp8), identity keyframes
# (Qwen-Image-Edit-2511 fp8 + Lightning LoRA) and upscale (SeedVR2 3B fp8) stages into ComfyUI's model folders.
# Run ON the GPU machine after setup_node.sh:
#     bash ~/studio/repo/setup/gpu/models_video.sh [zimage|wan|all|qwenedit|seedvr2|identity]
# all = zimage + wan (about 58 GB); identity = qwenedit + seedvr2 (about 35 GB); s2v = Wan 2.2 speech-to-video fp8 + wav2vec2 audio encoder (about 17 GB new).
# Idempotent: a file that already has the expected size is skipped, a stopped download resumes. Never deletes anything.
# File names and sizes come from the official ComfyUI workflow templates and the Hugging Face file listings
# (read 2026-12-10); sizes are checked after each download. Repos are taken from `main`: the repo head is printed
# at the end and saved in ~/studio/models.lock.txt. No Hugging Face token is needed (the repos are not gated).
set -euo pipefail
S="$HOME/studio"; V="$HOME/studio-venv"; C="$HOME/studio-cache"; M="$S/ComfyUI/models"
export HF_HOME="$C/hf" HF_HUB_DISABLE_TELEMETRY=1 TMPDIR="$S/tmp"
mkdir -p "$S/tmp" "$C/dl"
WHAT="${1:-all}"
HF="$V/bin/hf"; [ -x "$HF" ] || HF="$V/bin/huggingface-cli"
[ -x "$HF" ] || { echo "no hf command in $V/bin: run setup_node.sh first"; exit 1; }

# repo|path in repo|ComfyUI models folder|expected size in bytes
ZIMAGE=(
  "Comfy-Org/z_image_turbo|split_files/diffusion_models/z_image_turbo_bf16.safetensors|diffusion_models|12309866400"
  "Comfy-Org/z_image_turbo|split_files/text_encoders/qwen_3_4b.safetensors|text_encoders|8044982048"
  "Comfy-Org/z_image_turbo|split_files/vae/ae.safetensors|vae|335304388"
)
WAN=(
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/diffusion_models/wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors|diffusion_models|14294742832"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/diffusion_models/wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors|diffusion_models|14294742832"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors|loras|1226977424"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors|loras|1226977424"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors|text_encoders|6735906897"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/vae/wan_2.1_vae.safetensors|vae|253815318"
)
QWENEDIT=(
  "Comfy-Org/Qwen-Image-Edit|split_files/diffusion_models/qwen_image_edit_2511_fp8mixed.safetensors|diffusion_models|20533762817"
  "Comfy-Org/Qwen-Image|split_files/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors|text_encoders|9384670680"
  "Comfy-Org/Qwen-Image|split_files/vae/qwen_image_vae.safetensors|vae|253806246"
  "lightx2v/Qwen-Image-Edit-2511-Lightning|Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors|loras|849608296"
)
SEEDVR=(
  "Comfy-Org/SeedVR2|diffusion_models/seedvr2_3b_fp8_e4m3fn.safetensors|diffusion_models|3392794232"
  "Comfy-Org/SeedVR2|vae/seedvr2_ema_vae_fp16.safetensors|vae|501324814"
)
S2V=(
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/diffusion_models/wan2.2_s2v_14B_fp8_scaled.safetensors|diffusion_models|16394832474"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/audio_encoders/wav2vec2_large_english_fp16.safetensors|audio_encoders|630997322"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors|text_encoders|6735906897"
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged|split_files/vae/wan_2.1_vae.safetensors|vae|253815318"
)
case "$WHAT" in zimage) LIST=("${ZIMAGE[@]}");; wan) LIST=("${WAN[@]}");; all) LIST=("${ZIMAGE[@]}" "${WAN[@]}");;
  qwenedit) LIST=("${QWENEDIT[@]}");; seedvr2) LIST=("${SEEDVR[@]}");; identity) LIST=("${QWENEDIT[@]}" "${SEEDVR[@]}");; s2v) LIST=("${S2V[@]}");;
  *) echo "usage: $0 [zimage|wan|all|qwenedit|seedvr2|identity|s2v]"; exit 2;; esac
[ -d "$M" ] || { echo "no $M: run setup_node.sh first"; exit 1; }

need=0
for e in "${LIST[@]}"; do IFS='|' read -r repo path folder bytes <<<"$e"
  f="$M/$folder/$(basename "$path")"; kept="$C/models_keep/$folder/$(basename "$path")"
  [ "$(stat -c %s "$f" 2>/dev/null || echo 0)" = "$bytes" ] || [ "$(stat -c %s "$kept" 2>/dev/null || echo 0)" = "$bytes" ] || need=$((need + bytes))
done
avail=$(df --output=avail -B1 "$HOME" | tail -1)
echo "to download: $((need / 1000000000)) GB; free: $((avail / 1000000000)) GB"
[ "$avail" -gt $((need + 10000000000)) ] || { echo "not enough free disk (need the download plus 10 GB)"; exit 1; }

for e in "${LIST[@]}"; do IFS='|' read -r repo path folder bytes <<<"$e"
  name="$(basename "$path")"; dest="$M/$folder/$name"; mkdir -p "$M/$folder"
  if [ "$(stat -c %s "$dest" 2>/dev/null || echo 0)" = "$bytes" ]; then echo "ok (already there) $folder/$name"; continue; fi
  kept="$C/models_keep/$folder/$name"     # put back a file kept by cleanup.sh --keep-models (instant, same disk)
  if [ "$(stat -c %s "$kept" 2>/dev/null || echo 0)" = "$bytes" ]; then mv "$kept" "$dest"; echo "restored $folder/$name from models_keep"; continue; fi
  echo "== $repo : $path"
  "$HF" download "$repo" "$path" --local-dir "$C/dl/$repo"
  got="$(stat -c %s "$C/dl/$repo/$path")"
  [ "$got" = "$bytes" ] || { echo "SIZE MISMATCH for $name: got $got, expected $bytes (the file changed upstream? tell Claude)"; exit 1; }
  mv "$C/dl/$repo/$path" "$dest"
  echo "installed $folder/$name ($((got / 1000000)) MB)"
done

echo "== repo heads (saved in $S/models.lock.txt)"
"$V/bin/python" - <<'PY' | tee -a "$S/models.lock.txt"
from huggingface_hub import HfApi
for repo in ("Comfy-Org/z_image_turbo", "Comfy-Org/Wan_2.2_ComfyUI_Repackaged", "Comfy-Org/Qwen-Image-Edit", "Comfy-Org/Qwen-Image",
             "lightx2v/Qwen-Image-Edit-2511-Lightning", "Comfy-Org/SeedVR2"):
    try:
        print(repo, HfApi().model_info(repo).sha)
    except Exception as e:
        print(repo, "head not readable:", e)
PY
echo "Done."
