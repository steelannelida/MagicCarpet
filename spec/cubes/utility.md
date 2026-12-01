# Utility

## Noise · `utility/noise` · 1×1

- Knob `level` 0..1, default 1. No inputs.
- `E0` (audio) = `(rng()·2 − 1)·level`, from a PRNG seeded with the cube id (deterministic per cube).
- Off: `E0 = 0`.
