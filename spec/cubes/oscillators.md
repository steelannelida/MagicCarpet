# Oscillators

Waveshapers read a phase on `W0` (a note or any `(0,1]` ramp) and give 0 when the phase is 0. Phase sources (`oscillator`, `phasor`) output `note`-type phases.

## Open

- No antialiasing in this version: saw, square and triangle are naive and alias at high frequencies.

## Sine · `oscillators/sine` · 1×1

- `E0 = sin(2π·W0)`, audio.

## Phasor · `oscillators/phasor` · 1×1

- Re-phaser / hard-sync utility. `W0` note, `N0` control (trigger), `E0` note.
- Knob `ratio`, log 0.125..16, default 1.
- `E0` is its own wrapped phase in `(0,1]`, advancing each sample by `phaseInc(W0)·ratio`.
- It restarts (next value = first increment) when `W0` turns on from 0 and whenever `N0` triggers.
- `W0 = 0` gives `E0 = 0` and resets the phase.

## Oscillator · `oscillators/oscillator` · 1×1

- Free-running phase source, works as LFO or audio oscillator. `W0` freq (Hz), `N0` control (trigger), `E0` note.
- Knob `freq`, log 0.01..20000 Hz, default 1.
- Frequency = knob + `W0` (Hz, added). Negative frequencies run backwards.
- `E0` = wrapped phase in `(0,1]`, never 0 while running.
- `N0` trigger resets the phase to 0 (next value = first increment).
- Off: `E0 = 0` and the phase resets.

## Triangle · `oscillators/triangle` · 1×1

- Waveshaper with skew; `W0` note, `N0` control, `E0` audio.
- Knob `skew`, 0..1, default 0.5. Skew `s` = knob + `N0` (attenuated), clamped to 0.001..0.999.
- Phase `x < s`: `E0 = −1 + 2x/s`, else `E0 = 1 − 2(x − s)/(1 − s)`. `x = 0` gives 0.

## Saw · `oscillators/saw` · 1×1

- `E0 = 2·W0 − 1`, audio. `W0 = 0` gives 0. No knob.

## Square · `oscillators/square` · 1×1

- Pulse waveshaper; `W0` note, `N0` control, `E0` audio.
- Knob `width`, 0..1, default 0.5. Width = knob + `N0` (attenuated), clamped to 0..1.
- `E0 = x ≤ width ? 1 : −1`. `x = 0` gives 0.
