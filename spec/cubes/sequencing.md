# Sequencing

## Sequencer · `sequencing/sequencer` · K×1, K = 1..32 (default 8)

- `W0` ramp, `N_j` ramps, `E0 = W0`, `S_j` ramps. No knobs.
- Param `mode`:
  - `step` (default): each ramp on `W0` plays the next step: `S_active = W0`. `W0` turning on starts at step 0; each restart of `W0` moves on one step, wrapping after the last. `W0 = 0` resets to step 0.
  - `cycle`: one ramp on `W0` runs through all steps in equal parts; the playing step's `S_j` is its position within the step, in `(0,1]`.
- `N_j > 0` plays step j directly: `S_j = N_j`. Param `solo` (default on): while any `N_j > 0`, the steps without N are silent; off: they keep playing.
- Other `S` are 0. Variants: Sequencer (step), Sequencer (cycle). Old sequencers (with step-length knobs) load in cycle mode.
- Off: every `S` is 0, `E0 = W0`.

## Triggered sequencer · `sequencing/triggered` · K×1, K = 1..32 (default 4)

- Param `switch`: `next` (default) or `now`.
- Step 0 is selected initially. A trigger on `N_j` selects step j: with `now` immediately; with `next` at the next restart or start of `W0` (the latest trigger wins). While `W0 = 0` a trigger selects at once.
- `S_sel = W0` while `W0 > 0`; every other `S` is 0. `E0 = W0`. The selected step is highlighted.
- Off: every `S` is 0, `E0 = W0`.

## Clips

Clips sit under a sequencer like clips on a DAW track. Common to all four kinds (K×1, K = 1..64 columns):

- Ports: `W0` and `E0` of the clip's signal type, `N_j` ramps (the header's step ramps), `S_j = N_j`.
- Position = `j + N_j` for the first column j with `N_j > 0` (columns from the clip's left edge). Not playing (all `N = 0`): `E0 = W0`, so a row of clips carries whichever is playing. Off: `E0 = W0`.
- Content is timed in columns and is as long as the clip: resizing cuts what passes the right edge or pads with empty time. Splitting at a column keeps what starts left of the line (cut at the line) on the left and moves the rest, shifted, to a new clip; joining concatenates clips of one kind side by side.
- ⌘+drag sideways shifts the content in time (quarter columns; Shift: sixteenths).
- Recording: hidden knob `arm` (0/1), toggled by the ● button (bottom-left of the first cell) or the editor, live and not undoable. While armed, `E0 = W0` and while the clip plays it samples W once per block (128 samples) with its position. A pass ends when the steps stop or the position jumps back; the pass becomes the content (`take`) and is appended to param `takes` (data, the last 8); earlier takes can be made the content again. Param `overdub` (bool, default off; note, ramp and time clips): new notes or segments go only where the content has a gap.

### Note clip · `sequencing/clip` · default 1×1

- Param `notes` (data): `{t, d, p}`: start and length in columns, MIDI pitch. Param `bend` (data): breakpoints `[[t, semitones]]`, linear between, constant beyond the ends, none = 0.
- Knob `transpose` (staff, int −48..48, default 0): added to every pitch while dragged; on release (or typed) it is baked into `notes` and returns to 0.
- Playing: `E0` is a note phase at `mtof(p + transpose + bend(position))` for the note with `t < position ≤ t + d` (the later one when notes overlap), restarting at each new note; between notes 0.
- Drawn on a staff when it reads well (at most 4 notes per column, within 19 semitones, no bends), else as a small piano roll with the bend curve.
- A recorded pass: runs of W > 0 split at silences and pitch jumps over 0.6 semitones become notes at their median pitch; deviations over 0.15 semitones become bend points (simplified to 0.12).
- Variants: Note (one column, one note), Note ×2, ×3, ×4 (equal notes in one column), Note clip (4 columns). Old note steps load as note clips (offset, repeats and gate become note times).

### Ramp clip · `sequencing/rampclip` · default 1×1

- Param `segs` (data): `{t, d, pts}`: start and length in columns, curve `pts` `[[x, y]]` with x 0..1 across the segment (default `[[0,0],[1,1]]`).
- Playing: inside a segment `E0 = interp(pts, (position − t)/d)` (at least 1e-9, so never 0); between segments 0.
- A recorded pass: one segment per run of W > 0 (split where W drops), its curve simplified to 0.01.
- Variants: Ramp step, Ramp ×2, ×3, ×4, Ramp clip (4 columns, 4 segments). Old ramp steps load as ramp clips.

### Time clip · `sequencing/timeclip` · default 1×1

- Param `segs` (data): `{t, d, start, speed}`: columns; start in seconds; speed relative to real time.
- Playing: inside a segment `E0 = start + speed · (seconds since the segment started)` (first sample `speed/sr`), 0 when that is ≤ 0; between segments 0. How far it runs depends on the tempo, not on the segment's length.
- A recorded pass: one segment per run of W > 0 (split where the slope changes by more than 0.05 s per block); start = the first value, speed = the average slope.
- Variants: Time step, Time clip (4 columns). Old time steps load as time clips.

### Level clip · `sequencing/levelclip` · default 4×1

- Param `points` (data): breakpoints `[[t, value]]`, straight lines between, constant beyond the ends; no limits on the value.
- Playing: `E0 = interp(points, position)`.
- A recorded pass: the samples simplified to 0.5% of their range.
- Variants: Level clip, Level step (one column, one value).
