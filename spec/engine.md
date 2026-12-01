# Engine

## Interface

- `Engine` (`scripts/engine/engine.js`) has no UI or platform dependency. It takes a topology table and commands (see [protocol.md](protocol.md)) and renders blocks.
- It runs inside an AudioWorklet (`scripts/engine/worklet.js`) and, unchanged, in the offline tests. The worklet accepts an initial topology in `processorOptions.topo` (used for deterministic offline renders).

## Scheduling

- Blocks of 128 samples. Cubes run once per block in topological order (Kahn); each processes the whole block.
- Connected inputs read the producer's output buffer; unconnected inputs read a shared zero buffer.

## A cube at run time

- The engine prepares attenuated inputs (`W`, `N`), raw inputs (`Wr`, `Nr`) and connected flags, smooths knobs, then calls the type's `process` when on, its `bypass` when off (default: `E = Wr`, `S = Nr`).
- Undeclared outputs are then filled with their raw opposite input.
- Knob values move toward their target with a one-pole filter (about 5 ms) per block; `k0` and `k` give the value at the start and end of the block. Integer knobs and infinite values jump.
- Events (from the computer keyboard) are queued on the cube and cleared after its block.

## Patch swap

- A new topology is applied between blocks. A cube keeps its runtime state when its id, type, size and params are unchanged; otherwise it starts fresh.

## Output

- Output cubes add into a stereo bus; the bus is clamped to ±1 and written to the device.
- Audio input channels are available to input cubes.

## Statistics

- For every output port the engine keeps the peak |value|, min, max and last value since the last report. The worklet reports them about every 2048 samples.
- CPU load = time spent in the engine / audio time, measured over about half a second.

## Open

- Determinism: cubes use `Math` functions that are not bit-identical across platforms.
- Resizing a cube or changing a param resets its state.
