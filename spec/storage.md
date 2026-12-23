# Storage

## Project file

JSON: `{format:'cubegrid', version:2, name, view:{s, ox, oy}, cubes:[{id, type, x, y, w, h, on, knobs:[], params:{}, inputs:{}, tr?}]}` (`tr: true` only on transposed cubes).

- Unknown cube types are skipped on load with a warning.
- Old cubes are migrated on load: `time/multiply` (knob K) -> `time/ratio` with knobs [K, 1]; `time/divide` (knob K) -> `time/ratio` [1, K]; `time/ratio` with params {num, den} -> knobs [num, den]; `sequencing/constant` -> `envelopes/constant`; `sequencing/note`, `sequencing/ramp`, `sequencing/rt` -> note, ramp and time clips; clips with several voices keep voice 0; sequencers with step-length knobs -> cycle mode.
- Version 1 files (no conduction across empty cells) load with an insulator in the first empty cell of every connection that conduction would add, so they keep their connections.
- Knob arrays are fitted to the cube's current knob list (missing values take defaults).

## Where projects live

- The current project is autosaved to browser local storage after every change and restored on start.
- Named projects are saved in local storage (File → Save, Open…).
- Files: Download (File menu or toolbar) writes `<name>.cubegrid.json`; Upload reads one.
- Examples live in `examples/` and are listed in `examples/index.json`. With no autosave, the first example opens.
- `examples/make.html` builds them from the cube definitions; `python3 examples/make.py` rewrites the JSON files.

## Examples

- **Three voices**: clock → ÷4 (bars) → 8-step sequencer; bass (saw → lowpass), mid (triangle) and lead (square → 1-pole lowpass) rows of note steps into a stereo mixer and audio out.
- **Keyboard synth**: keyboard → saw → lowpass → VCA → audio out; the keyboard's gate starts a Time since on that drives two phase timers and five linear stages (attack, decay, sustain, release) that form the envelope.

## History

- Every edit is one labelled entry in a linear undo history. A drag (knob, gain, move, paint, erase) is one entry.
- The history panel lists the entries; clicking one undoes or redoes up to it. The history is not saved with the project.
