# Oscillators

Waveshapers read a phase on `W0` (a note or any `(0,1]` ramp) and give 0 when the phase is 0. Phase sources (`oscillator`, `phasor`) output `note`-type phases.

## Open

- No antialiasing in this version: saw, square and triangle are naive and alias at high frequencies.

## Sine · `oscillators/sine` · 1×1

- `E0 = sin(2π·W0)`, audio.

## Phasor · `oscillators/phasor` · 1×1

- Re-phaser / hard-sync utility. `W0` note, `N0` note (sync), `E0` note.
- Knob `ratio`, log 0.125..16, default 1.
- `E0` is its own wrapped phase in `(0,1]`, advancing each sample by `phaseInc(W0)·ratio`.
- The phase carries on through silences: `W0 = 0` gives `E0 = 0` but keeps the phase, and the next note continues from it.
- Sync: a trigger on `N0` (it starts or wraps) resets the phase to 0.

## Oscillator · `oscillators/oscillator` · 1×1

- Free-running phase source, works as LFO or audio oscillator. `W0` level, `N0` level, `E0` note.
- Param `mode`: `hz` (default) or `note`. Knob `freq` (hz mode: log 0.01..20000 Hz, default 1) or `note` (note mode: MIDI 0..127, default 60, typed values may leave the range).
- Value = knob + `W0` + `N0`; frequency = value (hz) or `mtof(value)` (note). Negative frequencies run backwards.
- `E0` = wrapped phase in `(0,1]`, never 0 while running.
- Variants: Oscillator, Oscillator (note).
- Off: `E0 = 0` and the phase resets.

## FM operator · `oscillators/fm` · 1×1

- `W0` note, `N0` level, `E0` note. Knob `shift` 0..1 cycles, default 0.
- `E0 = wrap01(W0 + N0 + shift)` while `W0 > 0`, else 0 (phase modulation; scale N with its input gain).

## Triangle · `oscillators/triangle` · 1×1

- Waveshaper with skew; `W0` note, `N0` level, `E0` audio.
- Knob `skew`, 0..1, default 0.5. Skew `s` = knob + `N0` (attenuated), clamped to 0.001..0.999.
- Phase `x < s`: `E0 = −1 + 2x/s`, else `E0 = 1 − 2(x − s)/(1 − s)`. `x = 0` gives 0.

## Saw · `oscillators/saw` · 1×1

- `E0 = 2·W0 − 1`, audio. `W0 = 0` gives 0. No knob.

## Square · `oscillators/square` · 1×1

- Pulse waveshaper; `W0` note, `N0` level, `E0` audio.
- Knob `width`, 0..1, default 0.5. Width = knob + `N0` (attenuated), clamped to 0..1.
- `E0 = x ≤ width ? 1 : −1`. `x = 0` gives 0.
