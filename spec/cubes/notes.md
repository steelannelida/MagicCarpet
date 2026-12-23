# Notes

Cubes that convert or reshape notes (a note is a wrapped phase in `(0,1]`; its frequency is the phase increment × sr).

## Note → MIDI · `notes/tomidi` · 1×1

- `E0` (level) = `69 + 12·log2(f/440)` with `f = phaseInc(prev, W0)·sr` while `W0 > 0` (and `f > 0`), else 0.
- Off: `E0 = W0` (default bypass).

## Note → frequency · `notes/tofreq` · 1×1

- `E0` (level) = `phaseInc(prev, W0)·sr` in Hz while `W0 > 0`, else 0.
- Off: `E0 = W0` (default bypass).

## Portamento · `notes/glide` · 1×1

- Knob `rate` in semitones per second, log 1..2000, default 48.
- `E0` (note) is its own wrapped phase. Target pitch = pitch of `W0` (from its increment). When `W0` turns on from 0: the pitch jumps to the target and the phase restarts (first sample = one increment). While `W0 > 0`: the pitch moves toward the target by at most `rate/sr` semitones per sample and the phase advances at that pitch. `W0 = 0` → `E0 = 0`.
- Off: `E0 = W0`.

## Transpose · `notes/transpose` · 2×1

- Knobs `semitones` −48..48 (default 0) and `cents` −100..100 (default 0), both numbers. `N0` (level) adds semitones (e.g. vibrato); `N1` adds cents. `S` passes `N`.
- `E0` (note) is its own wrapped phase: it accumulates `phaseInc(prev, W0) · 2^((semitones + cents/100 + N0)/12)` per sample, and restarts (first sample = one shifted increment) when `W0` turns on. `W0 = 0` → `E0 = 0`.
- Off: `E0 = W0`.

## Note length · `notes/length` · 1×1

- `W0` note, `E0` note. Knob `length` log 0.01..10 s, default 0.25. Param `mode`: `fixed` (default) or `extend`.
- `E0` is its own wrapped phase advancing by the last increment of `W0` (the pitch of the latest note); it restarts (first value = one increment) when `W0` turns on from 0.
- fixed: `E0` sounds for `length` seconds from the note's start, however long `W0` holds it (shorter notes are lengthened, longer ones cut).
- extend: `E0` sounds while `W0 > 0` and for `length` seconds after it stops.
- Otherwise `E0 = 0`. Variants: Note length (fixed), Note tail (extend).

## Legato · `notes/legato` · 1×1

- `W0` note, `E0` note. `E0` is its own wrapped phase advancing by the last increment of `W0`: while `W0 = 0` the last pitch keeps sounding, and a new note changes the pitch without restarting the phase. 0 until the first note.
