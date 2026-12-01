# Filters

Topology-preserving (trapezoidal) designs. Cutoff knobs are log 10..20000 Hz, default 1000; N inputs on a cutoff add octaves (`cutoff · 2^N`). The cutoff is clamped to 1 Hz..0.49·sr. Coefficients are recomputed per sample while the cutoff input is connected or the knob is moving, otherwise once per block. State below 1e-15 is flushed to 0 once per block. Outputs are `audio` unless noted.

## Onepole · `filters/onepole` · 1×1

- Param `mode`: `lowpass` (default), `highpass`. Variants: "Lowpass 1-pole", "Highpass 1-pole".
- Knob `cutoff`; `N0` = octaves. `W0` any signal, `E0` audio (6 dB/oct).
- Lowpass DC gain 1; highpass blocks DC.
