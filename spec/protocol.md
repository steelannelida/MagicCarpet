# Protocol

UI and engine talk only through these messages, so the engine can live anywhere.

## Port names

`Wi`, `Ni` for inputs and `Ei`, `Si` for outputs, where `i` is the row or column inside the cube.

## UI to engine

- `{t:'topo', topo}`, `topo = {cubes:[{id, type, w, h, on, knobs, params, inputs:{port:{gain, enabled}}}], edges:[{from, out, to, inp}]}`. Sent on every structural change.
- `{t:'cmd', cmd}` for value changes: `{op:'setKnob', id, i, value}`, `{op:'setOn', id, value}`, `{op:'setInput', id, port, gain?, enabled?}`, `{op:'event', id, data}`.

## Engine to UI

- `{t:'stats', cpu, pk[], mn[], mx[], last[], out?}`. Arrays are indexed by output port: cubes in topology order, each with `E0..` then `S0..`. `out`: messages cubes left in `state.outbox` since the last stats, e.g. `{type:'take', id, sr, block, pts:[[position, value, samples]...]}` from a recording clip.

## Edit commands

Every edit is a serialisable command; `apply(project, cmd)` returns its inverse.

| Command | Effect |
| --- | --- |
| `add {cube}` / `remove {id}` | place or delete a cube |
| `move {id, x, y}` | move |
| `resize {id, w, h}` | resize; knobs keep their values by index |
| `replace {cube}` | swap a whole cube (used as an inverse) |
| `setParam {id, key, value}` | change a setting |
| `setKnob {id, i, value}`, `setOn {id, value}`, `setInput {id, port, gain?, enabled?}` | change a value |
| `batch {cmds}` | several commands as one step |

`add`, `remove`, `move`, `resize`, `replace` and `setParam` change the topology; the rest are sent to the engine as they are.
