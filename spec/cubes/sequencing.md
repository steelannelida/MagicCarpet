# Sequencing

## Sequencer · `sequencing/sequencer` · K×1, K = 1..32 (default 8)

- Knob per step: `length` 0..4, default 1 (relative length; 0 skips the step). `N_j` adds to step j's length.
- `W0` is the cycle ramp. While `W0 > 0`, the cycle is split into steps in proportion to their lengths; the playing step's `S_j` is its position within the step, in `(0,1]`; the other `S` are 0. When `W0 = 0` or all lengths are 0, every `S` is 0.
- `E0 = W0`.
- Off: every `S` is 0, `E0 = W0`.
