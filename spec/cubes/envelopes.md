# Envelopes

Envelopes are built from a phase timer plus stage cubes under it: each timer column plays one phase; a stage cube under that column shapes the level during it.

## Phase timer · `envelopes/timer` · K×1, K = 2..16 (default 3)

- `W0` is real time (`time`: seconds since the trigger, 0 = off). Knob `length` on columns 0..K−2: seconds, log 0.001..30, default 0.1. `N_j` (disabled by default) adds seconds to phase j; the total length of a phase is clamped to ≥ 0. The last column is the sustain phase (no knob, no N).
- `S_j` (j < K−1, ramp) = position within phase j in `(0,1]` while `cum_j < W0 ≤ cum_j + len_j`, else 0. Zero-length phases never play.
- `S_{K−1}` (ramp) = `1 − e^−(W0 − total)` while `W0 > total`, else 0: in `(0,1)`, approaching 1 (slope 1/s at the start, 63% after 1 s), so a stage under it approaches its target.
- `E0` (time) = release time: seconds since `W0` went from >0 to 0 (first sample = 1/sr), counting on until `W0` turns on again (then 0); 0 before the first release. A second timer on `E0` gives release phases.
- Off: all `S` and `E0` are 0.

## Linear stage · `envelopes/linear` · 1×1

- `W0` (level) is the level coming from the stage to the left; `N0` is this stage's ramp (from a timer's `S`). Knob `target` −1..1 (number, soft), default 1.
- `N0 = 0`: `E0 = W0`.
- When `N0` triggers, the start level is captured from `W0` of the previous sample (kept across blocks; the stage to the left has already switched to passing 0). While `N0 > 0`: `E0 = start + (target − start)·min(N0, 1)`.
- Off: `E0 = W0`.

## Exponential stage · `envelopes/exp` · 1×1

- Same ports and knob as the linear stage, but geometric: `E0 = start·(target/start)^t`, `t = min(N0, 1)`.
- A zero start or target is replaced by ±0.0001 (the sign of the other end, + if both are 0). If start and target have different signs, it glides linearly instead.
- Off: `E0 = W0`.

## Constant stage · `envelopes/constant` · K×1, K = 1..16 (default 1)

- Knob `value` −1..1 (number, soft), default 0.5.
- The step plays while any `N_j > 0` (a step ramp from a sequencer column or an envelope timer column). While playing, `E0 = value`; otherwise `E0 = W0`, so a row of constant steps carries whichever value is playing.
- `S` is undeclared: `N` passes through.
- Off: `E0 = W0`.
- Formerly the Constant step (`sequencing/constant`); migrated on load.
