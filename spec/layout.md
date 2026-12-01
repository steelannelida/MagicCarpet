# Source layout

| Path | Content |
| --- | --- |
| `index.html`, `css/` | the page and its styles |
| `scripts/model/` | cubes, project, edges, commands (DOM-free) |
| `scripts/engine/` | engine and worklet entry (DOM-free) |
| `scripts/cubes/` | one file per cube, in one folder per category, plus `lib.js` and `categories.js` |
| `scripts/ui/` | view, tools, panels, keys, audio host, storage |
| `examples/` | example projects |
| `tests/` | test suite (see [testing.md](testing.md)) |

- Cube files are imported by both the UI and the worklet, so they must not touch the DOM.
- Each category folder has an `index.js` listing its cubes; `scripts/cubes/index.js` builds the registry.
