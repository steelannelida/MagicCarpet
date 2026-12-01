# Testing

## Suite

`tests/index.html` runs in a browser against a static server; `tests/run.sh` runs it in headless Chrome and prints failures and `RESULT: PASS` or `FAIL`.

- `model.test.js`: edges (including multi-cell cubes), occupancy, type resolution, commands and undo, JSON round trip.
- `engine.test.js`: order, default bypass, undeclared outputs, input gain and enabling, knob smoothing, state across topology swaps, stats, output clamping. Uses test-only cube types from `fixtures.js`.
- `cubes/<category>.test.js`: behaviour of each cube, run through the real `processCube` by `helpers.js` (`runCube`).
- `tests/check.sh <module>` loads one module in isolation (syntax and imports) without the registry.
- Every registered cube is also checked automatically: it has the required spec fields and runs on and off without NaN.

## UI tests

`tests/ui.html` loads the app in an iframe and drives it with synthetic pointer and key events: library brush and drag, paint, select, move, knob drag, staff click, LED, copy/paste, delete, erase, tile, resize, input mute, history jump, search, autosave, inspector. Run with `tests/ui.sh`.

## Gaps

- No automated test of real audio output; checked by hand.
