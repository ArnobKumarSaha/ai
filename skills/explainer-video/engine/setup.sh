#!/usr/bin/env bash
set -euo pipefail
src=$(cd "$(dirname "$0")" && pwd); kit=${KIT:-$HOME/.local/share/explainer-video}
for t in node npm ffmpeg ffprobe; do command -v "$t" >/dev/null || { echo "missing: $t" >&2; exit 1; }; done
py=${PYTHON:-}; if [ -z "$py" ]; then for p in python3.12 python3.11 python3.10; do command -v "$p" >/dev/null && { py=$p; break; }; done; fi
[ -n "$py" ] || { echo "need Python 3.10 to 3.12 (set PYTHON)" >&2; exit 1; }
mkdir -p "$kit"; cp "$src"/{engine.js,style.css,render.mjs,mix.py,tts.py,check.py,package.json,package-lock.json} "$kit/"; cd "$kit"
[ -d node_modules/gsap ] || npm ci --no-audit --no-fund --silent
if ! venv/bin/python -c 'import kokoro, soundfile, faster_whisper' 2>/dev/null; then
  "$py" -m venv venv; venv/bin/pip install -q --upgrade pip
  venv/bin/pip install -q torch==2.6.0 --index-url https://download.pytorch.org/whl/cpu
  venv/bin/pip install -q kokoro==0.9.4 soundfile numpy faster-whisper https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
fi
echo "ready: $kit"
