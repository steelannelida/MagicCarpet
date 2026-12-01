# Signals

## Format

- Every port carries one float per sample, in blocks of 128 samples (Float64 in the JS engine).
- No clamping between cubes. The device output is clamped to ±1 and NaN is replaced by 0.
- Cubes never output NaN or infinity; an invalid result is 0.

## Types

The type of an output is declared by its cube; it only drives colour and help. Any output may feed any input.

| Type | Values |
| --- | --- |
| `audio` | nominally -1..1 |
| `ramp` | `(0,1]` while running, 0 = off. Restarts by dropping. |
| `note` | wrapped phase `(0,1]` at the note's frequency, 0 = off |
| `rt` | real time: seconds since start, 0 = off |
| `gate` | `(0,1]` = on with that velocity, 0 = off |
| `freq` | Hz |
| `control` | any value, mostly -1..1 or 0..1 |

- An output declared "same as an input" takes the type of whatever feeds that input.
- Pitch knobs use MIDI note numbers (60 = C4, 69 = A4 = 440 Hz).

## Conventions

- Cubes that read ramps, notes, real time or gates distinguish 0 (off) strictly from any positive value.
- Trigger: a signal turns on (0 → positive) or restarts (drops while staying positive).
- The frequency of a note is its per-sample phase increment, wrapped: `(x − prev) mod 1`, and `x` itself on the first sample after 0.

## Open

- On the first sample after one note hands over to another, the increment is not the new note's frequency, so pitch readers may see one odd sample.
