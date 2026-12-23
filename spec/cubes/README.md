# Cubes

## Definition

Each cube type is one module (`scripts/cubes/<category>/<name>.js`) exporting an object:

| Field | Meaning |
| --- | --- |
| `type` | codename `category/name` |
| `name`, `symbol`, `help`, `synonyms` | display name, inline SVG symbol (24×24, `currentColor`), user-facing description, search words |
| `category` | library group and cube colour ([categories](#categories)) |
| `size`, `resize` | default `{w, h}`; allowed ranges `{w:[min,max], h:[min,max]}` for variable-size cubes |
| `ports(c)` | declared ports per side: `{W:[…h], N:[…w], E:[…h], S:[…w]}`; each entry is a type, `{type, enabled:false}`, or null |
| `knobs(c)` | one knob per cell, or several with `part:[from,to]` (a horizontal slice of the cell): `{cell:[x,y], name, unit, min, max, def, step, scale:'lin'|'log'|'int', ui:'arc'|'number'|'staff'|'none', soft, part, px, bake}`; `px` = drag pixels per unit; `bake`: a drag or typed change is written into the content by the cube's `bake()` |
| `params` | settings shown in the inspector: `{key, name, type:'enum'|'number'|'bool'|'data', options, def}`; `data` params (e.g. clip notes) are edited elsewhere, not in the inspector |
| `fit(c)` | optional: adjusts params after a resize (clips cut their content) |
| `variants` | library entries with preset params, knobs and/or `size` |
| `bake(c, delta)`, `shift(c, dt)` | optional: params after a baked knob change / after moving the content by dt columns |
| `cut(params, a, b)`, `join([[params, x, w]...])`, `take(c, pts, block)` | clips: content of columns a..b; content of clips joined at offsets x; content from a recorded pass |
| `toggle` | what on/off means for this cube |
| `init(c)`, `process(c, n, ctx)`, `bypass(c, n, ctx)` | audio: state, processing when on, processing when off |
| `draw(g, c, ui)` | optional extra drawing at full zoom |
| `mirrorSymbol` | the symbol is geometry (wires): drawn mirrored on a transposed cube |
| `buttons(c)` | optional clickable areas: `{name, cell, rect: [x0,y0,x1,y1] (cell fractions), knob?, value?, event?, scrub?: {port, perCell}}`. A click sets the knob live (not undoable) and/or sends the event to the engine; `scrub` areas also send `{type: 'seek', t}` while dragged sideways from the port's last value |

The `help` text is what the user sees; the category files below are the spec for behaviour.

## Categories

Categories are not fixed: move cubes between files freely. Each file lists its cubes with ports, knobs, params and the rule for every output.

| Category | File |
| --- | --- |
| Sequencing | [sequencing.md](sequencing.md) |
| Time | [time.md](time.md) |
| Oscillators | [oscillators.md](oscillators.md) |
| Shapers | [shapers.md](shapers.md) |
| Filters | [filters.md](filters.md) |
| Envelopes | [envelopes.md](envelopes.md) |
| Utility | [utility.md](utility.md) |
| Notes | [notes.md](notes.md) |
| Math | [math.md](math.md) |
| Routing & mixing | [routing.md](routing.md) |
| Input & output | [io.md](io.md) |
