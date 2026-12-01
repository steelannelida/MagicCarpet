#!/bin/sh
# Run the unit test suite in headless Chrome. Needs a static server at the repo root:
#   python3 -m http.server 8765
# Usage: tests/run.sh [-v]   (prints failures and the result line; everything with -v)
OUT=$(python3 "$(dirname "$0")/cdp.py" "http://127.0.0.1:${PORT:-8765}/tests/index.html" 120)
if [ "$1" = "-v" ]; then echo "$OUT"; else echo "$OUT" | grep -E -A1 "^FAIL" ; echo "$OUT" | grep -E "passed|RESULT"; fi
echo "$OUT" | grep -q "RESULT: PASS"
