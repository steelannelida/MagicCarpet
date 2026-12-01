#!/bin/sh
# UI tests in headless Chrome (needs the static server). Prints failures and the result line; -v for everything.
OUT=$(python3 "$(dirname "$0")/cdp.py" "http://127.0.0.1:${PORT:-8765}/tests/ui.html" 120)
if [ "$1" = "-v" ]; then echo "$OUT"; else echo "$OUT" | grep -E -A1 "^FAIL" ; echo "$OUT" | grep -E "passed|RESULT"; fi
echo "$OUT" | grep -q "RESULT: PASS"
