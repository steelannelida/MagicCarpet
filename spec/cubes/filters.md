# Filters

Topology-preserving (trapezoidal) designs. Cutoff knobs are log 10..20000 Hz, default 1000; N inputs on a cutoff add octaves (`cutoff · 2^N`). The cutoff is clamped to 1 Hz..0.49·sr. Coefficients are recomputed per sample while the cutoff input is connected or the knob is moving, otherwise once per block. State below 1e-15 is flushed to 0 once per block. Outputs are `audio` unless noted.

## Onepole · `filters/onepole` · 1×1

- Param `mode`: `lowpass` (default), `highpass`. Variants: "Lowpass 1-pole", "Highpass 1-pole".
- Knob `cutoff`; `N0` = octaves. `W0` any signal, `E0` audio (6 dB/oct).
- Lowpass DC gain 1; highpass blocks DC.

## SVF · `filters/svf` · 2×1

- Multimode state-variable filter (Cytomic trapezoidal SVF). `W0` audio in, `E0` audio out; `S0`/`S1` undeclared (pass `N0`/`N1` through).
- Cell 0: knob `cutoff`, `N0` = octaves. Cell 1: knob `Q`, log 0.5..20, default 0.707; `N1` adds to Q linearly; Q is clamped ≥ 0.1.
- Param `mode`: lowpass (default), highpass, bandpass, notch, allpass, lowshelf, highshelf, peak.
- Param `gain`: dB −24..24, default 6; used by lowshelf, highshelf, peak (peak = bell, with Q as its width).
- Param `poles`: 2 (default), 4, 8. 4 and 8 cascade 2 or 4 identical sections (all modes; Q is per section).
- Variants: Lowpass, Highpass, Bandpass, Notch, Allpass, Low shelf, High shelf, Peak, Lowpass 4-pole, Lowpass 8-pole.
- Bandpass has unity (0 dB) gain at the cutoff for any Q; Q sets the bandwidth. State that blows up (non-finite or > 1e9) is reset to 0.

## Differentiator · `filters/differentiator` · 1×1

- Knob `scale`, log 1e-5..10, default 0.001. `W0` any, `E0` control.
- `E0 = (W0 − previous W0) · sr · scale`. The first sample after loading has previous = its own value (no spike).

## Integrator · `filters/integrator` · 1×1

- Knob `gain`, log 0.001..1000, default 1. `W0` any, `N0` control (reset), `E0` control.
- Each sample `E0 += W0 · gain / sr`; the state is clamped to ±1e6.
- A trigger on `N0` resets the state to 0 (that sample then accumulates normally). Off: state resets, `E0 = W0`.

## DC block · `filters/dcblock` · 1×1

- One-pole (TPT) highpass. Knob `cutoff`, log 1..200 Hz, default 10. No N inputs.
- `W0` any, `E0` same type as `W0`.

## Parametric EQ · `filters/eq` · 3×1

- One 2-pole band (Cytomic trapezoidal SVF, peak/shelf forms as in SVF). `W0` audio in, `E0` audio out; `S0..S2` undeclared.
- Cell 0: knob `freq`, log 10..20000 Hz, default 1000; `N0` = octaves. Cell 1: knob `gain`, −24..24 dB, default 0, step 0.1; `N1` adds dB. Cell 2: knob `Q`, log 0.1..20, default 0.707; `N2` adds to Q (clamped ≥ 0.1).
- Param `shape`: `peak` (default; bell, gain at `freq`, Q sets width), `lowshelf`, `highshelf` (full gain reached at the extremes). Variants: "Parametric EQ", "Low shelf EQ", "High shelf EQ".
- 0 dB gain is transparent (output = input). Coefficients per sample while any N is connected or a knob moves. Blown-up state is reset to 0.
