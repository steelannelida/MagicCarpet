#!/bin/sh
# Run the test suite in headless Chrome. Needs a static server at the repo root:
#   python3 -m http.server 8765
# Usage: tests/run.sh [filter]   (prints failures and the result line; full output with -v)
URL="http://127.0.0.1:${PORT:-8765}/tests/index.html"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT=$("$CHROME" --headless=new --disable-gpu --virtual-time-budget=120000 --dump-dom "$URL" 2>/dev/null | sed -n '/<pre/,/<\/pre>/p' | sed -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&amp;/\&/g')
if [ "$1" = "-v" ]; then echo "$OUT"; else echo "$OUT" | grep -E "FAIL|ERROR|passed|RESULT" ; fi
