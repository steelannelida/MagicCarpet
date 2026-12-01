#!/bin/sh
# Offline render through the real AudioWorklet (needs the static server).
python3 "$(dirname "$0")/cdp.py" "http://127.0.0.1:${PORT:-8765}/tests/audio.html" 60
