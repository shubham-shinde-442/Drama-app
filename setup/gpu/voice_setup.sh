#!/usr/bin/env bash
# Voice environment on the GPU machine (Qwen3-TTS): a separate Python 3.12 venv, ~/studio/voice-venv. Run ON the GPU machine
# after setup_node.sh:  bash ~/studio/repo/setup/gpu/voice_setup.sh      (about 5-10 min; idempotent; prints VOICE SETUP DONE)
# Separate from ~/studio-venv because qwen-tts pins transformers==4.57.3 and accelerate==1.12.0 (not checked against ComfyUI).
# Models (about 9 GB) are downloaded on the first voice run into ~/studio-cache/hf. No Hugging Face token is needed.
set -euo pipefail
S="$HOME/studio"; V="$S/voice-venv"
cat > "$S/voice_env.sh" <<'EOT'
export PATH="$HOME/.local/bin:$PATH"
export UV_PYTHON_INSTALL_DIR=~/studio/python UV_CACHE_DIR=~/studio-cache/uv
export HF_HOME=~/studio-cache/hf TMPDIR=~/studio/tmp
EOT
mkdir -p "$S/tmp"
# shellcheck disable=SC1091
source "$S/voice_env.sh"
[ -x "$V/bin/python" ] || uv venv --python 3.12 "$V"
uv pip install --python "$V/bin/python" torch==2.14.1 torchaudio --index-url https://download.pytorch.org/whl/cu130
uv pip install --python "$V/bin/python" qwen-tts soundfile numpy
echo "== checks"
"$V/bin/python" -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
"$V/bin/python" -c "import qwen_tts; print('qwen_tts import ok')"
uv pip list --python "$V/bin/python" | grep -i -E "^(torch|transformers|accelerate|qwen)"
echo "VOICE SETUP DONE"
