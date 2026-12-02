# UI

## Screen

- Top: menu bar (File, Edit, View, Help) and toolbar. Top right: CPU meter and ENGINE on/off. Open menus draw above everything else.
- Toolbar, as icon buttons with the name and shortcut in the tooltip: new, open, save; the tools; cut, copy, paste; undo, redo; computer keyboard. Then the project name.
- Left: search box, cube library by collapsible category, action history (collapsible, collapsed by default; the state is remembered). The search filters the library and the history by name, category, type, description and synonyms.
- Centre: the grid.
- Bottom: description of the hovered library item or cube (or the selection), and the inspector of the selected cube.

## Grid view

- Canvas 2D; pan (scroll, Space+drag, middle drag, Pan tool) and zoom (pinch, Ctrl/⌘+scroll, + and −, 0 = fit). The view is saved with the project.
- Light grid lines run across the whole canvas.
- Level of detail by cell size: below 14 px a cube is a coloured square; from 24 px it shows its symbol; from 48 px its name, knobs, custom drawing and on/off LED.

## Cubes

- Colour = category. On: full colour; off: dark with a dashed border; sleeping (all outputs constant since the last report): dimmed.
- The title strip shows symbol and name (the variant's name when the cube's params match a library variant); the LED in the top-right corner shows and toggles on/off.
- A declared output (not a pass-through) shows a small tab in the colour of its signal type, pointing out of the edge at the port.
- Knobs draw as an arc with the value below (`arc`), a large number (`number`), or a note on a staff (`staff`, see Notation).

## Edges

- A stripe on the shared boundary shows the signal type of the producing port (colours in `SIGNALS`).
- A blunt triangle inside the receiving cube shows the signal: grey when the engine is off, dark when constant 0, light grey when constant non-zero, brighter with the peak level while changing, red when audio exceeds ±1.
- A muted input draws a hollow triangle; gain shrinks the triangle; negative gain adds a red outline.

## Tools

- Select (V): click selects, Shift+click adds or removes, drag on empty space selects a rectangle, drag a selected cube moves the selection (only where it fits), arrows nudge.
- Paint (B): click or drag on empty cells places copies of the brush. The brush is the clicked library item, or the selected cube when B is pressed. Alt+click picks a cube as the brush.
- Erase (E): click or drag removes cubes.
- Tile (T): drag a rectangle; it fills with copies of the selection (or the brush) wherever a whole copy fits.
- Pan (H).
- Cut, copy, paste, duplicate (⌘X/C/V/D): paste and duplicate show a ghost that follows the pointer; click places it if it fits, Esc cancels.
- Library: click an item to make it the brush (Paint tool); drag an item onto the grid to place one.
- Resize: a selected variable-size cube shows a handle in its bottom-right corner; size can also be typed in the inspector.

## Direct manipulation

- Knob: drag vertically (full range in 200 px; Shift = 1/10), Alt+scroll steps, double-click types a value (numbers, `inf`, note names like `Eb3`).
- Staff knob: drag the staff vertically for pitch (6 px per semitone); a click toggles on/off. The title and readout strips move the cube like its body.
- Input triangle: click mutes/unmutes, drag sets gain (−2..2), double-click resets.
- LED: click toggles on/off; O toggles the selection.
- Edits never reset sound; every edit is an undoable step (see [storage.md](storage.md)).

## Inspector

For one selected cube: on/off, size, params, knob values, and gain/enabled of connected inputs (and of inputs disabled by default).

## Computer keyboard

- M (or the toolbar button) makes the computer keyboard a note keyboard for Keyboard cubes: A row = white keys from C, W E T Y U O P = black keys, Z/X = octave, C/V = velocity. While on, these keys do not trigger tools.

## Notation

- A `staff` knob shows its pitch on a five-line staff running across the whole cube, with its own clef. Pitch is rounded to the nearest semitone and spelled with flats; the readout below adds cents.
- Note steps show their rhythm with one cell = one quarter: 2 cells = half, 3 = dotted half, 4 = whole, longer = tied notes. With repeats r each note lasts cells/r quarters, written as the largest plain (or dotted) value that fits, with a tuplet number when it is not exact (1 cell × 3 = sixteenth triplets, 2 cells × 3 = eighth triplets); short repeats are beamed together.
- Off: rests of the same values instead of notes.
- Clefs: bass 15mb, bass 8vb, bass, treble, treble 8va, treble 15ma. A note keeps its clef while it lies from five staff positions below to thirteen above the bottom line; outside that it takes the clef whose staff centre is nearest (ties go to the higher clef). A note shown for the first time takes the treble or bass clef when it fits one of them. Octave clefs print an "8" or "15".
- Playing: lit, with a playhead line across the whole length.

## Open

- No touch support; no minimap.
