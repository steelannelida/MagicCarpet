# Routing & mixing

## Routing · `routing/through` · 1×1

- Bool params `we`, `ws`, `ne`, `ns` (W→E, W→S, N→E, N→S); default `we` only. `E0 = (we?W0:0) + (ne?N0:0)`, `S0 = (ws?W0:0) + (ns?N0:0)`. Output types follow the routed input.
- Variants: Wire →, Wire ↓, Turn → ↓, Turn ↓ →, Cross (we+ns), Corners (ws+ne), Split W (we+ws), Split N (ne+ns), Merge → (we+ne), Merge ↓ (ws+ns).
- `symbol` draws the active routes as lines between edge midpoints.
- Off: both outputs are 0 (bypass breaks the connections).

## Multiplexer · `routing/mux` · 1×K, K = 2..16 (default 2)

- Inputs `W_i`, control `N0`. Knobs `t_i` on rows 0..K−2: thresholds (number, soft), default `(i+1)/K`.
- Index = number of thresholds `≤ N0`. `E0 = W_index`. `E_i` (i ≥ 1) are declared and 0.
- Off: all `E` are 0.

## Demultiplexer · `routing/demux` · 1×K, K = 2..16 (default 2)

- Same thresholds and index rule as the multiplexer. `W0 → E_index`; the other `E` are 0.
- Off: all `E` are 0.
