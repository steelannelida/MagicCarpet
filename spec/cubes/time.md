# Time

Cubes that make, scale and convert ramps and real time.

## Clock · `time/clock` · 1×1

- Knob `tempo` 20..300 BPM, default 120, step 1. `N0` adds to the tempo (BPM).
- `E0` is a ramp: one `(0,1]` ramp per beat; the first sample after starting is one increment (never 0 while running); it restarts by dropping.
- Off = stopped: `E0 = 0` and the position resets, so turning on starts at the beginning of a beat. `S0 = N0`.

## Ramp ratio · `time/ratio` · 1×1

- Knobs `N` and `M` (integers 1..64, defaults 2 and 1), drawn side by side as `N:M`, each dragged on its own half of the cell. Output is N ramps for every M input ramps, phase-locked.
- Each restart of `W0` (a drop while `W0 > 0`) sets `count = (count + 1) mod M`. `E0 = wrap01((count + W0) / M · N)` while `W0 > 0` (so never 0 while running); `W0 = 0` gives `E0 = 0` and `count = 0`.
- Variants (preset knobs): 2:1, 3:1, 4:1, 1:2, 1:3, 1:4, 3:2, 2:3. Replaces the old `time/multiply` and `time/divide`; those, and ratios saved with `num`/`den` params, are migrated on load.

## Time → ramp · `time/rt2ramp` · 1×1

- Knob `period` 0.01..60 s (log), default 1.
- `E0 = wrap01(W0 / period)` while `W0 > 0`, else 0.

## Ramp → time · `time/ramp2rt` · 1×1

- `E0` = seconds since `W0` became positive (first sample `1/sr`); 0 while `W0 = 0`. Restarts of a running ramp do not reset it.

## Note → time · `time/note2rt` · 1×1

- Knob `root` MIDI note 0..127, default 60.
- While `W0 > 0`, `E0` accumulates `1/sr · f / f_root`, with `f = increment of W0 · sr`; it restarts at 0 when `W0` turns on and is 0 when off. At the root note it runs at real speed (for pitched sample playback).

## Time → note · `time/rt2note` · 1×1

- Knob `root` MIDI note 0..127, default 60.
- `E0 = wrap01(W0 · mtof(root))` while `W0 > 0`, else 0. Output is a note.

## Ramp → count · `time/unwrap` · 1×1

- `E0 = count + W0`, where `count` increments at each restart of `W0`; `W0 = 0` gives 0 and resets `count`. Output is control.
