# MagicCarpet

A web-based constructor kit for musical projects.

## Cube Grid

A web-based environment where a whole track or live setup is built from small square cubes on a 2D grid. Placement is patching: signals flow right and down between neighbouring cubes.

## Run it

Serve the repository root with any static server and open it in Chrome:

```
python3 -m http.server 8765
open http://localhost:8765/
```

Press **ENGINE** to start audio. Help → Shortcuts lists the controls; `help.html` (Help → Cube help and examples) describes every cube with a live example.

## Spec

The project is spec-driven: `spec/` describes the current state and is the source of truth. See `spec/README.md`.

## Tests

With the server running: `tests/run.sh` (headless Chrome), or open `http://localhost:8765/tests/`.

## Licence

MIT, see `LICENSE`.
