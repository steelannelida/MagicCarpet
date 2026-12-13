# Sequencing

## Sequencer · `sequencing/sequencer` · K×1, K = 1..32 (default 8)

- Knob per step: `length` 0..4, default 1 (relative length; 0 skips the step). `N_j` adds to step j's length.
- `W0` is the cycle ramp. While `W0 > 0`, the cycle is split into steps in proportion to their lengths; the playing step's `S_j` is its position within the step, in `(0,1]`; the other `S` are 0. When `W0 = 0` or all lengths are 0, every `S` is 0.
- `E0 = W0`.
- Off: every `S` is 0, `E0 = W0`.

## Note step · `sequencing/note` · K×1, K = 1..16 (default 1)

- Knob `pitch` (staff), MIDI note 12..120, default 60. Params: `repeats` 1..32 (default 1), `gate length` 0.05..1 (default 1), `offset` 0..0.95 (default 0).
- The step plays while any `N_j > 0`; the first such column is the playing one.
- While playing, `E0` is a note: a phase that starts at its first increment and wraps in `(0,1]`, at the pitch's frequency. Otherwise `E0 = W0`.
- Offset: for the first `offset` of the run (all K columns) the step is playing but silent (`E0 = 0`); the note starts after it. Repeats and gate length then apply to the rest of the run.
- With repeats ×1 the phase runs on across all K columns and restarts only when a run starts; the note sounds for the first `gate length` of the run (columns counted as equal).
- With repeats r the whole run (all K columns) is split into r equal parts; each part restarts the note, which sounds for the first `gate length` of the part. In the gaps `E0 = 0`.
- Library variants: Note step, Note ×2, ×3, ×4.
- `S_j = N_j` always.
- Off: `E0 = W0`.

## Clip · `sequencing/clip` · K×V, K = 1..64 columns (default 4), V = 1..8 voices (default 1)

- A sequence of notes under a timeline header (a sequencer's `S` ramps on its `N` inputs), like a clip on a DAW track. Param `notes` (data): a list of `{t, d, p, v}`: start `t` and length `d` in columns from the clip's left edge, MIDI pitch `p`, voice `v` (row). Default: one C4 lasting the first column.
- Position = `j + N_j` for the first column `j` with `N_j > 0`. Voice v plays the note with `t < position ≤ t + d` (the later one when notes overlap): `E_v` is a note phase at its pitch, restarting at each new note. Between notes `E_v = 0`.
- Not playing (all `N = 0`): `E_v = W_v`, so a row of clips carries whichever is playing.
- The content is as long as the clip: resizing cuts notes past the right edge (and voices past the bottom) or pads with empty time.
- `S_j = N_j`. Off: `E_v = W_v`.

## Triggered sequencer · `sequencing/triggered` · K×1, K = 1..32 (default 4)

- Param `switch`: `next` (default) or `now`.
- Step 0 is selected initially. A trigger on `N_j` selects step j: with `now` immediately; with `next` at the next restart or start of `W0` (the latest trigger wins). While `W0 = 0` a trigger selects at once.
- `S_sel = W0` while `W0 > 0`; every other `S` is 0. `E0 = W0`. The selected step is highlighted.
- Off: every `S` is 0, `E0 = W0`.

## Ramp step · `sequencing/ramp` · K×1, K = 1..16 (default 1)

- Knob `K` int 1..32, default 1: ramps per run.
- The step plays while any `N_j > 0`; the first such column j (value x) is the playing one. Run position `p = (j + x) / w`; `E0 = wrap01(p · K)`. Otherwise `E0 = W0`.
- `S` is undeclared: `N` passes through.
- Off: `E0 = W0`.

## Time step · `sequencing/rt` · K×1, K = 1..16 (default 1)

- Knob `speed` 0.0625..16 (log), default 1.
- While any `N_j > 0`: `E0` = seconds since the run started × `speed` (first sample `speed/sr`). The run restarts when all `N` were 0 and some `N` turns positive. Otherwise `E0 = W0`.
- `S` is undeclared: `N` passes through.
- Off: `E0 = W0`.

## Constant step · `sequencing/constant` · K×1, K = 1..16 (default 1)

- Knob `value` −1..1 (number, soft), default 0.5.
- The step plays while any `N_j > 0` (a step ramp from a sequencer column or an envelope timer column). While playing, `E0 = value`; otherwise `E0 = W0`, so a row of constant steps carries whichever value is playing.
- `S` is undeclared: `N` passes through.
- Off: `E0 = W0`.
