# UI

## Screen

- Top: menu bar (File, Edit, View, Help) and toolbar. Top right: CPU meter and ENGINE on/off. Open menus draw above everything else.
- Toolbar, as icon buttons with the name and shortcut in the tooltip: new, open, save, download, upload; the tools; cut, copy, paste; undo, redo; computer keyboard. Then the project name. Hovering a button also describes it in the bottom panel.
- Left: search box, cube library by collapsible category (four square tiles per row showing the symbol; the name is in the tooltip and the bottom panel), action history (collapsible, collapsed by default; the state is remembered). The search filters the library and the history by name, category, type, description and synonyms.
- Centre: the grid.
- Bottom: description of the hovered library item or cube (or the selection), and the inspector of the selected cube.

## Grid view

- Canvas 2D; pan (scroll, Space+drag, middle drag, Pan tool) and zoom (pinch, Ctrl/⌘+scroll, + and −, 0 = fit). The view is saved with the project.
- Light grid lines run across the whole canvas.
- Level of detail by cell size: below 14 px a cube is a coloured square; from 24 px it shows its symbol; from 48 px its name, knobs, custom drawing and on/off LED.

## Cubes

- Colour = category. On: full colour; off: dark with a dashed border; sleeping (all outputs constant since the last report): dimmed.
- The title strip shows symbol and name (the variant's name when the cube's params and knobs match a library variant); the LED in the top-right corner shows and toggles on/off.
- A declared output (not a pass-through) shows a small tab in the colour of its signal type, pointing out of the edge at the port.
- Knobs draw as an arc with the value below (`arc`), a large number (`number`), or a note on a staff (`staff`, see Notation).

## Edges

- A stripe on the shared boundary shows the signal type of the producing port (colours in `SIGNALS`).
- A connection across empty cells draws a line along them in the colour of its type: dashed while constant 0 or with the engine off, brighter and glowing with the level while it changes.
- A blunt triangle inside the receiving cube shows the signal: grey when the engine is off, dark when constant 0, light grey when constant non-zero, brighter with the peak level while changing, red when audio exceeds ±1.
- A muted input draws a hollow triangle; gain shrinks the triangle; negative gain adds a red outline.

## Tools

- Select (V): click selects, Shift+click adds or removes, drag on empty space selects a rectangle, drag a selected cube moves the selection (only where it fits), Alt+drag copies it (Alt may be pressed or released during the drag), arrows nudge.
- Paint (B): click or drag on empty cells places copies of the brush. The brush is the clicked library item, or the selected cube when B is pressed. Alt+click picks a cube as the brush.
- Erase (E): click or drag removes cubes.
- Tile (T): drag a rectangle; it fills with copies of the selection (or the brush) wherever a whole copy fits.
- Wire (W): drag a path over empty cells or wires to lay wire cubes (`routing/through`), with turns where it bends (straight runs are only needed after pass-through outputs; empty cells conduct). Paths run right and down only; dragging back removes the last cells. The first piece takes its input from the side with a neighbour, the last sends to the side with a neighbour (otherwise straight on). On an existing wire the route is added, making a crossing or merge.
- Insert (I): click a grid line to insert an empty column or row across the whole grid; everything beyond shifts by one. Connections across the line keep working (the new empty cell conducts; a pass-through output gets a straight wire); a resizable cube spanning the line grows by one; a fixed one blocks the insert. Edit → Delete column/row at cursor is the reverse: cubes inside go, spanning resizable cubes shrink, the rest closes up.
- Pan (H).
- Esc: cancels placing; otherwise returns to Select from another tool; in Select clears the selection.
- Cursor: one grid cell, drawn with corner brackets in the Select tool. Clicking an empty cell puts it there; clicking a cube puts it on the cube's top-left cell; a rectangle selection puts it on the rectangle's corner. Arrows move it when nothing is selected (with a selection they move the cubes, and the cursor follows). Esc keeps it.
- Cut, copy, paste, duplicate (⌘X/C/V/D): paste places at the cursor when it fits there; otherwise, and for duplicate, a ghost follows the pointer; click places it if it fits, Esc cancels.
- Wires give way: a non-wire cube moved, nudged, pasted, painted, dropped or resized onto wire cubes replaces them (one undo step). Other cubes block.
- Library: click an item to make it the brush (Paint tool); drag an item onto the grid to place one.
- Resize: a selected cube shows a handle in its bottom-right corner. Dragging it resizes along the cube's resizable sides and fills identical copies along fixed sides, like a spreadsheet fill handle (copies that do not fit are skipped). Size can also be typed in the inspector.

## Direct manipulation

- Knob: drag vertically (full range in 200 px; Shift = 1/10), Alt+scroll steps, double-click returns it to its default. ⌘+double-click, or Enter with one cube selected (its first knob), types a value (numbers, `inf`, note names like `Eb3`).
- Staff knob: drag the staff vertically for pitch (6 px per semitone); with several cubes of the same type selected, all of them move by the same interval (group transpose). ⌘+drag sideways sets a note step's offset, in sixteenths (Shift: 32nds). A click does nothing (the LED toggles on/off). The title and readout strips move the cube like its body.
- Input triangle: click mutes/unmutes, drag sets gain, double-click resets. Gain is unlimited (also when typed in the inspector); the drag is pseudo-logarithmic: fine near 0, about ±1 at 100 px and ±200 at 400 px (Shift = 1/10), rounded to 3 significant digits.
- LED: click toggles on/off; O toggles the selection.
- Cube buttons (e.g. the transport's ▶ ■): a click acts at once and is not recorded in the history.
- Edits never reset sound; every edit is an undoable step (see [storage.md](storage.md)).

## Clips

- Selecting one clip replaces the description panel with the clip editor (the bottom panel grows): a piano roll for one voice (voice tabs when the clip has several), time in columns with quarter-column lines, other voices faint, the playhead while playing.
- Click on empty space adds a note (length = the last one set, default one column) and dragging sets its length; drag a note to move it in time and pitch; drag its right end for its length (snap: quarter column; Shift: 1/16). Double-click or ⌫ deletes; arrows nudge (Shift: octave or 1/16). Wheel scrolls the pitch (Shift: octaves). Every gesture is one undo step.
- ● Rec: while armed and the clip plays, notes from the computer keyboard (M) are recorded at the playhead (start and length rounded to quarter columns).
- Edit menu: Split clip at cursor (⌘E; at the cursor's column; notes that start before the line stay, cut at the line), Join clips (⌘J; selected clips side by side in the same rows), Clip from note steps (a selected row of note steps becomes one clip; offset, repeats and gate become note times; steps that are off are left out).

## Inspector

For one selected cube: on/off, size, params, knob values, and gain/enabled of connected inputs (and of inputs disabled by default). Rows flow into columns; what does not fit the panel height continues to the right, with a horizontal scrollbar.

## Computer keyboard

- M (or the toolbar button) makes the computer keyboard a note keyboard for Keyboard cubes: A row = white keys from C, W E T Y U O P = black keys, Z/X = octave, C/V = velocity. While on, these keys do not trigger tools.

## Notation

- A `staff` knob shows its pitch on a five-line staff running across the whole cube, with its own clef. Pitch is rounded to the nearest semitone and spelled with flats; the readout below adds cents.
- Note steps show their rhythm with one cell = one quarter: 2 cells = half, 3 = dotted half, 4 = whole, longer = tied notes. With repeats r each note lasts cells/r quarters, written as the largest plain (or dotted) value that fits, with a tuplet number when it is not exact (1 cell × 3 = sixteenth triplets, 2 cells × 3 = eighth triplets); short repeats are beamed together.
- Offset: rests for the delay, then the notes over the rest of the length.
- Off: rests of the same values instead of notes.
- Clefs: bass 15mb, bass 8vb, bass, treble, treble 8va, treble 15ma. A note keeps its clef while it lies from five staff positions below to thirteen above the bottom line; outside that it takes the clef whose staff centre is nearest (ties go to the higher clef). A note shown for the first time takes the treble or bass clef when it fits one of them. Octave clefs print an "8" or "15".
- Playing: lit, with a playhead line across the whole length.

## Open

- No touch support; no minimap.
