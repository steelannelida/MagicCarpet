# Time

Cubes that make, scale and convert ramps and real time.

## Clock · `time/clock` · 1×1

- Knob `tempo` 20..300 BPM, default 120, step 1. `N0` adds to the tempo (BPM).
- `E0` is a ramp: one `(0,1]` ramp per beat; the first sample after starting is one increment (never 0 while running); it restarts by dropping.
- Off = stopped: `E0 = 0` and the position resets, so turning on starts at the beginning of a beat. `S0 = N0`.

## Ramp ×K · `time/multiply` · 1×1

- Knob `K` int 1..32, default 2.
- `E0 = W0·K` wrapped into `(0,1]`; `W0 = 0` gives 0. One input ramp becomes K faster ramps.

## Ramp ÷K · `time/divide` · 1×1

- Knob `K` int 1..64, default 4.
- Each restart of `W0` (a drop while `W0 > 0`) sets `count = (count + 1) mod K`. `E0 = (count + W0) / K`.
- `W0 = 0` gives `E0 = 0` and resets `count` to 0. A run starting from 0 begins at `count = 0`.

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
