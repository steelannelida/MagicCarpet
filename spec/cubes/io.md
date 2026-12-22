# Input & output

Cubes that connect the grid to the speakers, the microphone and the computer keyboard.

## Audio out · `io/out` · 1×K, K = 1..8 (default 2)

- Knob per row `gain` -60..+12 dB (−60 = −inf), default 0; interpolated per sample.
- Adds `W_i · gain` to output channel `i mod 2` (row 0 left, row 1 right, row 2 left again …).
- `E_i = W_i` (undeclared; W passes on).
- Off: nothing is sent to the output; `E_i = W_i`.

## Audio in · `io/audio-in` · 1×K, K = 1..8 (default 2)

- Knob per row `gain` -60..+12 dB, default 0.
- `E_i = input channel i · gain`; 0 if that channel is missing. Output is audio.
- The app requests the microphone only when a project contains this type.
- Off: `E_i = 0`.

## Keyboard · `io/keyboard` · 1×1

- Knob `transpose` int −24..24 semitones, default 0.
- Events `{type:'on'|'off', note, vel}` (MIDI note, vel 0..1) arrive in `c.events` and are applied at the start of each block. Monophonic, last-note priority: held notes form a stack; releasing the newest falls back to the previous held one.
- `E0` is a note at `note + transpose`: the phase restarts (first sample one increment) at every new note-on and every fall-back, and runs wrapped in `(0,1]`. 0 when nothing is held.
- `S0` (level) is the gate: the velocity of the current note while a key is held, else 0. A note-on with velocity 0 uses 0.8.
- Off: `E0 = 0`, `S0 = 0`, held notes are forgotten.
