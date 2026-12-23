# Testing

## Suite

`tests/index.html` runs in a browser against a static server; `tests/run.sh` runs it in headless Chrome and prints failures and `RESULT: PASS` or `FAIL`. The shell scripts use `tests/cdp.py`, which drives headless Chrome over the DevTools protocol in real time and waits for the page's `RESULT` line.

- `model.test.js`: edges (including multi-cell cubes), occupancy, type resolution, commands and undo, JSON round trip.
- `engine.test.js`: order, default bypass, undeclared outputs, input gain and enabling, knob smoothing, state across topology swaps, stats, output clamping. Uses test-only cube types from `fixtures.js`.
- `examples.test.js`: every cube's generated example (help page) loads, connects and makes sound for one second (except the keyboard, audio input and insulator).
- `cubes/<category>.test.js`: behaviour of each cube, run through the real `processCube` by `helpers.js` (`runCube`).
- `tests/check.sh <module>` loads one module in isolation (syntax and imports) without the registry.
- Every registered cube is also checked automatically: it has the required spec fields and runs on and off without NaN.

## UI tests

`tests/ui.html` loads the app in an iframe and drives it with synthetic pointer and key events: library brush and drag, paint, select, move, knob drag, staff click, LED, copy/paste, delete, erase, tile, resize, input mute, history jump, search, autosave, inspector. Run with `tests/ui.sh`.

## Audio test

`tests/audio.html` (`tests/audio.sh`) renders a transport → clock → 2:1 → sequencer → one-note clips (and one 8-column clip) → sine → audio out patch through the real AudioWorklet in an OfflineAudioContext and checks level, channel routing and the pitch of every step.

## Gaps

- Hearing it on a real device is checked by hand.
