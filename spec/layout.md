# Source layout

| Path | Content |
| --- | --- |
| `index.html`, `help.html`, `css/` | the app, the help page and their styles |
| `scripts/model/` | cubes, project, edges, commands, generated examples (DOM-free) |
| `scripts/engine/` | engine and worklet entry (DOM-free) |
| `scripts/cubes/` | one file per cube, in one folder per category, plus `lib.js` and `categories.js` |
| `scripts/ui/` | view, tools, panels, keys, audio host, storage, clip editor, help page |
| `examples/` | example projects |
| `tests/` | test suite (see [testing.md](testing.md)) |

- Cube files are imported by both the UI and the worklet, so they must not touch the DOM. Helpers shared by several cubes of a category live next to them without a default export (e.g. `sequencing/cliplib.js`).
- Each category folder has an `index.js` listing its cubes; `scripts/cubes/index.js` builds the registry.
