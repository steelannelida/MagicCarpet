#!/bin/sh
# Check that one module loads (syntax, imports) without touching the shared registry.
# Usage: tests/check.sh scripts/cubes/math/minus.js
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
"$CHROME" --headless=new --disable-gpu --virtual-time-budget=10000 --dump-dom "http://127.0.0.1:${PORT:-8765}/tests/check.html?m=../$1" 2>/dev/null | sed -n '/<pre/,/<\/pre>/p' | sed -e 's/<[^>]*>//g'
