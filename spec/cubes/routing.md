# Routing & mixing

## Routing · `routing/through` · 1×1

- Bool params `we`, `ws`, `ne`, `ns` (W→E, W→S, N→E, N→S); default `we` only. `E0 = (we?W0:0) + (ne?N0:0)`, `S0 = (ws?W0:0) + (ns?N0:0)`. Output types follow the routed input.
- Variants: Turn → ↓, Turn ↓ →, Corners (ws+ne), Split W (we+ws), Split N (ne+ns), Merge → (we+ne), Merge ↓ (ws+ns), Merge → ↓ (all four). No straight wires or crossing: empty cells conduct.
- `symbol` draws the active routes as lines between edge midpoints.
- Off: both outputs are 0 (bypass breaks the connections).
- Straight runs need no cube (empty cells conduct); a straight piece is still useful after a pass-through output.

## Insulator · `routing/insulator` · 1×1

- Param `dir`: `h` (blocks signals from the left), `v` (blocks signals from above) or `both`. Default `h`.
- No ports; stops empty-cell conduction on its axis, transparent on the other (see [grid.md](../grid.md)).
- Variants: Insulator | (h), Insulator — (v), Insulator + (both).

## Multiplexer · `routing/mux` · 1×K, K = 2..16 (default 2)

- Inputs `W_i`, level `N0`. Knobs `t_i` on rows 0..K−2: thresholds (number, soft), default `(i+1)/K`.
- Index = number of thresholds `≤ N0`. `E0 = W_index`. `E_i` (i ≥ 1) are declared and 0.
- Off: all `E` are 0.

## Demultiplexer · `routing/demux` · 1×K, K = 2..16 (default 2)

- Same thresholds and index rule as the multiplexer. `W0 → E_index`; the other `E` are 0.
- Off: all `E` are 0.

## Crossfade mux · `routing/xfade` · 1×K, K = 2..16 (default 2)

- Knobs `p_i` on every row: positions (number, soft), default `i/(K−1)`.
- `E0` interpolates linearly between `W_i` and `W_{i+1}` where `N0` lies between `p_i` and `p_{i+1}`; below `p_0` it is `W_0`, above `p_{K−1}` it is `W_{K−1}`. `E_i` (i ≥ 1) are declared and 0.
- Off: all `E` are 0.

## Broadcast · `routing/broadcast` · 1×K, K = 1..16 (default 2)

- Every `E_i = W0`.
- Off: `E_i = W_i` (default bypass).

## Mixer · `routing/mixer` · 1×1

- Knob `gain` in dB, −60..+12, default 0 (−60 = −∞), interpolated per sample.
- `E0 = W0` (type of `W0`). `S0 = N0 + W0·gain` (audio). Stack mixers vertically to sum.
- Off: `E0 = W0`, `S0 = N0`.

## Mixer ×K · `routing/mixerk` · 1×K, K = 2..16 (default 4)

- Knob `gain` dB (−60..+12, default 0) on every row.
- `E_i = W_i`. `S0 = N0 + Σ W_i·gain_i` (audio).
- Off: `E_i = W_i`, `S0 = N0`.

## Stereo mixer · `routing/stereo` · 2×K, K = 2..16 (default 4)

- Column 0 knobs `volume` dB (−60..+12, default 0); column 1 knobs `pan` −1..1, default 0, equal-power: `L = cos((p+1)π/4)`, `R = sin((p+1)π/4)`. Gains interpolated per sample.
- `W_i` are mono inputs. `E0 = Σ W_i·vol_i·L_i` (left), `E1 = Σ W_i·vol_i·R_i` (right); `E_i` (i ≥ 2) are declared and 0. `N` and `S` are undeclared (N passes to S).
- Off: all `E` are 0.
- Minimum height is 2 (a single row has no E1 for the right channel).

## A/B mix · `routing/ab` · 1×1

- Knob `mix` 0..1, default 0.5, interpolated per sample. `E0 = mix·N0 + (1 − mix)·W0` (type of `W0`). `S` is undeclared (N passes to S).
- Off: `E0 = W0`.

## Gain · `routing/gain` · 1×1

- Knob `gain` −60..+24 dB, default 0; −60 is −inf (mutes).
- `E0 = W0 · 10^((gain + N0)/20)`; N0 is in dB. Below −120 dB in total the output is 0.

## VCA · `routing/vca` · 1×1

- `W0` any, `N0` level (linear, e.g. an envelope), `E0` same as W0. Knob `gain` −60..+24 dB, default 0; −60 mutes.
- `E0 = W0 · N0 · 10^(gain/20)`. Nothing on N gives silence.
