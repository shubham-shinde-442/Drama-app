#!/usr/bin/env bash
# Set up one GPU machine (n6 or n7) for the studio. Run ON the GPU machine, as yourself (no root):
#     bash ~/studio/repo/setup/gpu/setup_node.sh            # after sync.sh push has copied the code
# Idempotent: safe to re-run; finished steps are skipped. It only creates/changes things under
# ~/studio, ~/studio-venv, ~/studio-cache and ~/.local/bin/uv(x). It never deletes anything and
# never touches ~/gen-* or ~/gen2-* (older sessions; the owner cleans those up separately).
# No secrets are written: the Hugging Face token is asked for at run time by start_comfy.sh/stages.
set -euo pipefail

# ---- pinned versions (checked 2026-12-06; see docs/content/GPU_SETUP.md for sources) ----
UV_VERSION="0.13.9"                 # released 2026-11-17
PY_VERSION="3.12"
TORCH_INDEX="https://download.pytorch.org/whl/cu130"   # ComfyUI requires cu130+ on NVIDIA
TORCH_PIN="torch==2.14.1 torchvision torchaudio"        # 2.14.1+cu130 ran on n7 on 2026-11-13
COMFY_REPO="https://github.com/Comfy-Org/ComfyUI.git"
COMFY_REF="v0.46.0"                 # released 2026-11-18
# Custom nodes: "folder|git url|commit". Stage agents add lines here (pin a full commit hash).
CUSTOM_NODES=(
  "ComfyUI-VideoHelperSuite|https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite.git|4d907bee61e92c2e65af3bd6383a4e4d356126d1"
)
WITH_SAGE="${WITH_SAGE:-0}"         # 1 = also build SageAttention 2.2.0 (needs nvcc; optional)

S="$HOME/studio"; V="$HOME/studio-venv"; C="$HOME/studio-cache"
say() { printf '\n== %s\n' "$*"; }

say "1/7 Checks (disk, GPU, RAM)"
df -h "$HOME" | tail -1 | awk '{print "home disk free: " $4 " (need about 60-120 GB for models)"}'
if command -v nvidia-smi >/dev/null; then
  nvidia-smi --query-gpu=name,memory.used,memory.total,driver_version --format=csv,noheader
  echo "GPU processes right now (someone else may be using the card):"
  nvidia-smi --query-compute-apps=pid,used_memory --format=csv,noheader || true
else
  echo "WARNING: nvidia-smi not found; is this a GPU machine?"
fi
free -g 2>/dev/null | awk 'NR==2{print "RAM free: " $7 " GB of " $2 " GB (shared machine)"}' || true
for old in "$HOME"/gen-* "$HOME"/gen2-*; do
  [ -e "$old" ] && echo "note: old session folder $old exists (not touched; owner cleanup item)"
done

say "2/7 Folders (private: chmod 700)"
mkdir -p "$S" "$C" "$S/logs" "$S/repo"
chmod 700 "$S" "$C"

say "3/7 uv $UV_VERSION into ~/.local/bin (no root)"
export PATH="$HOME/.local/bin:$PATH"
if ! command -v uv >/dev/null || [ "$(uv --version | awk '{print $2}')" != "$UV_VERSION" ]; then
  curl -LsSf "https://astral.sh/uv/${UV_VERSION}/install.sh" | env UV_INSTALL_DIR="$HOME/.local/bin" UV_NO_MODIFY_PATH=1 sh
fi
uv --version

say "4/7 Python $PY_VERSION venv at ~/studio-venv"
export UV_PYTHON_INSTALL_DIR="$S/python" UV_CACHE_DIR="$C/uv"
if [ ! -x "$V/bin/python" ]; then
  uv python install "$PY_VERSION"
  uv venv --python "$PY_VERSION" "$V"
fi
chmod 700 "$V"
"$V/bin/python" --version

say "5/7 PyTorch (CUDA 13.0 build, about 3-4 GB download)"
if ! "$V/bin/python" -c "import torch,sys; sys.exit(0 if torch.__version__.startswith('2.14.1') else 1)" 2>/dev/null; then
  # shellcheck disable=SC2086
  uv pip install --python "$V/bin/python" $TORCH_PIN --index-url "$TORCH_INDEX"
fi
"$V/bin/python" - <<'PY'
import torch
print("torch", torch.__version__, "cuda", torch.version.cuda, "available:", torch.cuda.is_available())
if torch.cuda.is_available():
    p = torch.cuda.get_device_properties(0)
    print(f"GPU {p.name}, sm_{p.major}{p.minor}, {p.total_memory/2**30:.1f} GiB")
    print("compiled arch list:", torch.cuda.get_arch_list())
PY

say "6/7 ComfyUI $COMFY_REF + pinned custom nodes into ~/studio/ComfyUI"
if [ ! -d "$S/ComfyUI/.git" ]; then
  git clone --quiet "$COMFY_REPO" "$S/ComfyUI"
fi
git -C "$S/ComfyUI" fetch --quiet --tags origin
git -C "$S/ComfyUI" -c advice.detachedHead=false checkout --quiet "$COMFY_REF"
uv pip install --python "$V/bin/python" -r "$S/ComfyUI/requirements.txt"
for entry in "${CUSTOM_NODES[@]}"; do
  IFS='|' read -r name url commit <<<"$entry"
  d="$S/ComfyUI/custom_nodes/$name"
  [ -d "$d/.git" ] || git clone --quiet "$url" "$d"
  git -C "$d" fetch --quiet origin
  git -C "$d" -c advice.detachedHead=false checkout --quiet "$commit"
  [ -f "$d/requirements.txt" ] && uv pip install --python "$V/bin/python" -r "$d/requirements.txt"
  echo "custom node $name @ ${commit:0:12}"
done
uv pip install --python "$V/bin/python" "huggingface_hub[hf_xet]"
if [ "$WITH_SAGE" = "1" ]; then
  if command -v nvcc >/dev/null; then
    uv pip install --python "$V/bin/python" triton
    uv pip install --python "$V/bin/python" --no-build-isolation "sageattention==2.2.0" \
      || echo "WARNING: SageAttention build failed; ComfyUI still works without it."
  else
    echo "SKIP SageAttention: nvcc (CUDA toolkit) not found and we cannot install it without root."
  fi
fi

say "7/7 Summary"
du -sh "$S" "$V" "$C" 2>/dev/null || true
echo "ComfyUI commit: $(git -C "$S/ComfyUI" rev-parse HEAD)"
echo "Done. Next: bash ~/studio/repo/setup/gpu/start_comfy.sh"
