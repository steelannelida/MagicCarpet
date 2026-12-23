# Time

Cubes that make, scale and convert ramps and real time.

A chain starts with transport → clock → sequencers.

## Transport · `time/transport` · 2×1

- No inputs. `E0` (time) = track time in seconds.
- Hidden knob `run` (int, `ui: 'none'`): 0 stopped (default), 1 playing, 2 paused. Set by the cube's buttons (live, not in the undo history; saved with the project).
- Buttons: ▶/❚❚ (cell 0, left half) plays or pauses; ■ (cell 0, right half) stops and rewinds. Dragging the time display (cell 1) sideways moves the position, 1 s per cell (Shift: ×0.1), and pauses a stopped transport.
- Playing: the position advances by `1/sr` per sample (first sample `1/sr`); paused: it holds; stopped: it is 0. `E0` = the position.
- Event `{type: 'seek', t}` sets the position (≥ 0).
- Off: `E0 = 0` and the position resets.

## Clock · `time/clock` · 1×1

- `W0` time. Knob `tempo` 20..300 BPM, default 120, step 1; `N0` adds to the tempo (BPM). Param `out`: `beat` (default) or `bar`; param `beats` (per bar) 1..16, default 4.
- Beat position: while `W0` runs smoothly it advances by `ΔW0 · BPM/60` (tempo changes bend it); when `W0` turns on, steps back, or jumps by more than 0.05 s (a seek) it is recomputed as `W0 · BPM/60`.
- `E0` = `wrap01(position)` (beat) or `wrap01(position / beats)` (bar): a ramp that is never 0 while `W0 > 0`.
- `W0 = 0`: `E0 = 0` (the clock stands still) and the position resets.
- Variants: Clock, Bar clock. Off = stopped: `E0 = 0`. `S0 = N0`.

## Ramp ratio · `time/ratio` · 1×1

- Knobs `N` and `M` (integers 1..64, defaults 2 and 1), drawn side by side as `N:M`, each dragged on its own half of the cell. Output is N ramps for every M input ramps, phase-locked.
- Each restart of `W0` (a drop while `W0 > 0`) sets `count = (count + 1) mod M`. `E0 = wrap01((count + W0) / M · N)` while `W0 > 0` (so never 0 while running); `W0 = 0` gives `E0 = 0` and `count = 0`.
- Variants (preset knobs): 2:1, 3:1, 4:1, 1:2, 1:3, 1:4, 3:2, 2:3. Replaces the old `time/multiply` and `time/divide`; those, and ratios saved with `num`/`den` params, are migrated on load.

Out-of-range modes (param `range`) bring a value x outside 0..1 back: `continue` (x), `clamp`, `wrap` (to `(0,1]`), `fold` (back and forth, period 2).

## Ramp curve · `time/rampmap` · 1×1

- Param `pts` (data): breakpoints `[[x, y]]` in ramp units, default `[[0,0],[1,1]]`, edited in the bottom panel (input across, output up).
- `E0 = max(1e-9, interp(pts, W0))` while `W0 > 0` (linear between points, constant beyond the ends), else 0.
- Variants: Ramp curve, Ease in, Ease out, Swing.

## Time → ramp · `time/rt2ramp` · 1×1

- Knob `length` 0.01..60 s (log), default 1: the time that is 1 on the ramp. Param `range`, default `wrap`.
- `E0 = range(W0 / length)` while `W0 > 0`, else 0. With `wrap` it is a repeating ramp.

## Ramp → time · `time/ramp2rt` · 1×1

- Knob `length` 0.01..60 s (log), default 1: the time for a ramp value of 1. Param `range`, default `continue`.
- `E0 = range(W0) · length` while `W0 ≠ 0`, else 0.

## Time since on · `time/elapsed` · 1×1

- `W0` any. `E0` (time) = seconds since `W0` became non-zero (first sample `1/sr`); 0 while `W0 = 0`. Changes of a non-zero `W0` do not reset it. Starts envelope timers from a gate.

## Note → time · `time/note2rt` · 1×1

- Knob `root` MIDI note 0..127, default 60. Param `track` (key tracking) 0..2, default 1.
- While `W0 > 0`, `E0` accumulates `(f / f_root)^track / sr`, with `f = increment of W0 · sr`; it restarts at 0 when `W0` turns on and is 0 when off. At the root note it runs at real speed (for pitched sample playback); track 1 doubles the speed per octave, track 0 ignores the pitch.

## Time → note · `time/rt2note` · 1×1

- Knob `root` MIDI note 0..127, default 60. Param `track` 0..2, default 1. The inverse of Note → time.
- Speed s = increment of `W0` · sr (the first value after off counts as the increment). While `W0 > 0`, `E0` is a phase that restarts when `W0` turns on and advances by `f_root · k / sr`, with `k = sign(s)·|s|^(1/track)` (track 0: k = 1). `W0 = 0` gives 0.

## Time offset · `time/offset` · 1×1

- Knob `offset` −10..10 s (number, soft), default 0; `N0` adds seconds. `E0 = W0 + offset` while `W0 > 0` and the result is > 0, else 0.

## Time scale · `time/scale` · 1×1

- Knob `factor` log 0.0625..16 (soft), default 1; `N0` adds to it. `E0 = W0 · factor` while `W0 > 0` and the result is > 0, else 0.

## Time reverse · `time/reverse` · 1×1

- Knob `from` log 0.01..60 s (soft), default 1; `N0` adds seconds. `E0 = from − W0` while `W0 > 0` and the result is > 0, else 0.

## Time curve · `time/timemap` · 1×1

- Param `pts` (data): breakpoints `[[in, out]]` in seconds, default `[[0,0],[1,1]]`, edited in the bottom panel.
- While `W0 > 0`: `E0` = the curve at `W0` (linear between points; past the last point it continues at the last segment's slope), 0 when that is ≤ 0. `W0 = 0` gives 0.

## Ramp → count · `time/unwrap` · 1×1

- `E0 = count + W0`, where `count` increments at each restart of `W0`; `W0 = 0` gives 0 and resets `count`. Output is level.
