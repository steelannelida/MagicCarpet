# Notes

Cubes that convert or reshape notes (a note is a wrapped phase in `(0,1]`; its frequency is the phase increment × sr).

## Note → MIDI · `notes/tomidi` · 1×1

- `E0` (control) = `69 + 12·log2(f/440)` with `f = phaseInc(prev, W0)·sr` while `W0 > 0` (and `f > 0`), else 0.
- Off: `E0 = W0` (default bypass).

## Note → frequency · `notes/tofreq` · 1×1

- `E0` (freq) = `phaseInc(prev, W0)·sr` in Hz while `W0 > 0`, else 0.
- Off: `E0 = W0` (default bypass).
