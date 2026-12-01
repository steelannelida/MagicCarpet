# Shapers

Memoryless waveshapers. Each is 1×1: `W0` any signal, `N0` control (adds dB to the drive). Knob `drive`, −24..+48 dB, default 0 (a real gain, not −∞). `E0 = f(W0 · 10^(drive/20))`, output type same as `W0`. Non-finite results are 0.

## Hardclip · `shapers/hardclip` · 1×1

- `f(x) = clamp(x, −1, 1)`.

## Softclip · `shapers/softclip` · 1×1

- `f(x) = tanh(x)`.

## Fold · `shapers/fold` · 1×1

- `t = (x + 1) mod 4` (floored); `f = t < 2 ? t − 1 : 3 − t`. Reflects at ±1 (triangle wave of a ramp).

## Wrap · `shapers/wrap` · 1×1

- `f = ((x + 1) mod 2, floored) − 1`. Values leaving ±1 reappear on the other side (wavewarping).

## Softplus · `shapers/softplus` · 1×1

- `f(x) = ln(1 + eˣ)`, computed as `max(0, x) + log1p(exp(−|x|))` so large inputs stay finite. Note `f(0) = ln 2`.
