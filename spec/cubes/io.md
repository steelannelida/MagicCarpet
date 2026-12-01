# Input & output

Cubes that connect the grid to the speakers, the microphone and the computer keyboard.

## Audio out · `io/out` · 1×K, K = 1..8 (default 2)

- Knob per row `gain` -60..+12 dB (−60 = −inf), default 0; interpolated per sample.
- Adds `W_i · gain` to output channel `i mod 2` (row 0 left, row 1 right, row 2 left again …).
- `E_i = W_i` (undeclared; W passes on).
- Off: nothing is sent to the output; `E_i = W_i`.
