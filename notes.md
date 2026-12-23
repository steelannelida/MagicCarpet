UI:
* Opened menus are displayed behind other UI elements, should be in front
* Cubes that have meaningful north ouputs, should have some sort of marking there
* Tool modes should be icons, not text buttons (text can be in the tooltip); I think we need the standard action icons (new/open/save/copy/paste/undo/redo) as well
* History should be collapsible as well, maybe even collapsed by default



* cmd+c,x,v for copy/cut/paste
* when paintbrush is on and ESC is presset, switch to select mode
* when hovering over tools, display tooltip in the bottom description field
* Need download
* Cube layout in the library: multiple cubes per row (let's start with 4): just squares & symbols, no names.
* Note cube:
  * Should have the staff all the way through when stretched; the length of the note should reflect the size; when muted, should display the pause symbol instead
* ramp multiplier/divider: maybe replace 1 with one, but with a ratio
* need note shift cube (shift by some number of elements)
* need parametric 2-pole eq
* need tools: insert row/column (wires through existing connections); maybe also delete column action
* need tool: wiring (drawing wires)
* need resize for all elements. When an element is not resizable, tile copies instead (kinda like in spreadsheet)
* need constant step for seq/envelope
* we should allow dragging a non-wire cube over a wire with replace


* modulation gain shouldn't have limits. the dial should be "infinite", with pseudo-
* alt + drag = copy
* double click on a knob = return to default value
* ramp ratio: let them all look the same, the 2 numbers N:K - each of them dialable
* Inpector: when params don't fit, scroll horizontally, add a scrollbar
* Notes:
  * A click on the note shouldn't disable, only on the "enable" topright corner
  * Need an "offset" parameter for the note to start later in the cycle. CMD + Horizontal dragging of the note should also work on that
  * When multiple notes are selected and one is dragged up/down pitchwise, all should do the same (group transpose)


* Sequencer should by default do 1 step per ramp, not the whole sequence. The sequence per ramp should be an option
* similarly, clock gives 1 ramp per beat
* when pasted or when moving cursor with arrows, don't automatically select the cube. This is more consistent with text editing

1. yes, let time stay `(0, +inf)`
2. I meant WOEO, corrected in the doc
3. Let it stay, I missed it.
4. Both R->T and T->R cubes should have the time length that correspond to "1" on the ramp. For R->T the "out of range" means the behavior when ramp goes outside of 0..1. 0 still means "off"
5. The clock should stand still. From now on, the standard start of chain is transport -> clock -> sequencer(s)
6. Let's keep it, this might've been an accident.
7. yes, accebtable. I don't have any valuable projects yet
8. Ok
9. Ok
10. Old projects don't matter at this point
11. Right, the length is in beats, which means - we cannot specify the end value, it's gonna depend on the playback speed of the sequencer. Which means for time "notes" we can only specify start time and speed factor. Not sure how "bending" comes into play. Maybe we should 
12. For the current clips: we can only overdub pauses, since everything else is monophinic. Even that behaviour should be optional. In any case, we save the takes, but the current will be the last one recorded.
13. Finished it: "+ a button to copy it, to paste in the project tab"
14. Let's try that. We'll see what it looks like.



