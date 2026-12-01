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
