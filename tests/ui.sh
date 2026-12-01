#!/bin/sh
# UI tests in headless Chrome (needs the static server). Prints failures and the result line.
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
"$CHROME" --headless=new --disable-gpu --window-size=1500,1000 --virtual-time-budget=30000 --dump-dom "http://127.0.0.1:${PORT:-8765}/tests/ui.html" 2>/dev/null \
  | sed -n '/<pre/,/<\/pre>/p' | sed -e 's/<[^>]*>//g' -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&amp;/\&/g' | { if [ "$1" = "-v" ]; then cat; else grep -E "FAIL|passed|RESULT|^ "; fi; }
