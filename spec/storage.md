# Storage

## Project file

JSON: `{format:'cubegrid', version:1, name, view:{s, ox, oy}, cubes:[{id, type, x, y, w, h, on, knobs:[], params:{}, inputs:{}}]}`.

- Unknown cube types are skipped on load with a warning.
- Knob arrays are fitted to the cube's current knob list (missing values take defaults).

## Where projects live

- The current project is autosaved to browser local storage after every change and restored on start.
- Named projects are saved in local storage (File → Save, Open…).
- Files: File → Export writes `<name>.cubegrid.json`; Import reads one.
- Examples live in `examples/` and are listed in `examples/index.json`. With no autosave, the first example opens.

## History

- Every edit is one labelled entry in a linear undo history. A drag (knob, gain, move, paint, erase) is one entry.
- The history panel lists the entries; clicking one undoes or redoes up to it. The history is not saved with the project.
