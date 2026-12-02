# Notes

Cubes that convert or reshape notes (a note is a wrapped phase in `(0,1]`; its frequency is the phase increment × sr).

## Note → MIDI · `notes/tomidi` · 1×1

- `E0` (control) = `69 + 12·log2(f/440)` with `f = phaseInc(prev, W0)·sr` while `W0 > 0` (and `f > 0`), else 0.
- Off: `E0 = W0` (default bypass).

## Note → frequency · `notes/tofreq` · 1×1

- `E0` (freq) = `phaseInc(prev, W0)·sr` in Hz while `W0 > 0`, else 0.
- Off: `E0 = W0` (default bypass).

## Portamento · `notes/glide` · 1×1

- Knob `rate` in semitones per second, log 1..2000, default 48.
- `E0` (note) is its own wrapped phase. Target pitch = pitch of `W0` (from its increment). When `W0` turns on from 0: the pitch jumps to the target and the phase restarts (first sample = one increment). While `W0 > 0`: the pitch moves toward the target by at most `rate/sr` semitones per sample and the phase advances at that pitch. `W0 = 0` → `E0 = 0`.
- Off: `E0 = W0`.

## Transpose · `notes/transpose` · 2×1

- Knobs `semitones` −48..48 (default 0) and `cents` −100..100 (default 0), both numbers. `N0` (control) adds semitones (e.g. vibrato); `N1` adds cents. `S` passes `N`.
- `E0` (note) is its own wrapped phase: it accumulates `phaseInc(prev, W0) · 2^((semitones + cents/100 + N0)/12)` per sample, and restarts (first sample = one shifted increment) when `W0` turns on. `W0 = 0` → `E0 = 0`.
- Off: `E0 = W0`.
