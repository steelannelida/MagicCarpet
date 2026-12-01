# Utility

## Noise · `utility/noise` · 1×1

- Knob `level` 0..1, default 1. No inputs.
- `E0` (audio) = `(rng()·2 − 1)·level`, from a PRNG seeded with the cube id (deterministic per cube).
- Off: `E0 = 0`.

## Sample & hold · `utility/samplehold` · 1×1

- `N0` is the trigger (turns on or restarts), `W0` the signal. `E0` = the value `W0` had at the last trigger (0 initially). `E0` has the type of `W0`.
- Off: `E0 = W0`.

## Slope limiter · `utility/slew` · 1×1

- Knob `rate` in units per second, log 0.01..100000, default 10.
- `E0` follows `W0`, moving at most `rate/sr` per sample (starts at 0). Type of `W0`.
- Off: `E0 = W0`.

## Delay · `utility/delay` · 1×1

- Knob `time` in seconds, log 0.001..4, default 0.25. `N0` (disabled by default, attenuated) adds seconds; total clamped to 0..~4.4 s.
- `E0` = `W0` delayed by that time, linear interpolation, no feedback. Type of `W0`. Buffer ≈ 4.5 s, allocated in `init`.
- Off: `E0 = W0`.
