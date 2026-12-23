# Unsorted ideas/future features

## Model (aka grid: logical & saveable state)

* [v0] Cube on/bypass can have different meaning depending on cube
  * [v0] Empty cubes conduct the signals W->E and N->S if there are cubes on both sides
* Multiple planes, talking through portals
  * Short-circuit portals (single-sample delays) allowed only within 1 plane
  * Planes can run on different CPU cores
* Frozen regions (rect or unspecified)
* Phantoms
* Polyphonic regions
* [v0] Action history
* [v0] We can "transpose" cubes or whole selected regions, switching the meaning of N<->W and S<->E
* Dashboards
* Presets for subregions or planes
  * Application after layout/routing changes?
  * Or the cubes/routing within the region is also remembered
  * Preset manager is another cube. Its state is the current preset number
* Phantoms


### Where do the projects live

* [v0] Local storage
* [v0] Save/load local files
* [v0] JSON internal format
* Eventually server-side: private or public,

### Samples and other resources

* Upload (verify CC license, or maybe a partner website?)
* Adding by link to the library

### Cube spec:

ALL [v0]!

* Codename, display name, symbol, help description
* Shape & size (including variable dims)
* Signal interpretation for each I and O
* Knob or UI spec: range, interpretation, UI presentation
    * Input attenuation or disabling
* Graphics as inlined SVG
* Properties & settings accessible via inspector
* Actions on user interation (knobs behave standardly)
* Operation: what each output is equal to when on and when off
  * Default: passing unattenuated N to S in both modes, passing E to W when off

Use it as user-facing description, or at least base description on this.

### Signals

* [v0] (R) Ramp: linear rising edge in `(0:1]`, denoting time within a fixed interval: note, beat, bar, clip length, envolope phase. 0 means off.
* [v0] (T) Time: linear rising edge in `[0:+inf)` denoting time from a fixed moment. Sample/track/phase time.
* [v0] (O) Note, Oscillation: wrapped oscillation phase in `(0:1]` at the frequency of the single note
* [v0] (L) Level: generally, any number denoting a value, units are contextual. Can be level, multiplier, frequency etc.
* [v0] (A) Audio: audio signal, within [-1:1] at 0db amplitude.
* Chord (C): bitmap of on notes
* Midi (M): 2 or 3 minor bytes in the 32; message is transmitted once, 0 is silence

## Engine

* C++ engine:
  * Each cube as a C++ impl of the same interface that allows multi-input and multi-output
  * Constructable from the protocol (JSON) spec
  * Has inlinable method for processing 1 sample, virtual for processing a whole buffer that calls the inlinable
    * The virtual one can be defined in Base
  * Supports tight-loop regions
  * Supports fronzen (JIT-compiled) regions
  * Supports polyphonic invocation 

## Project structure

Separate directories for
* html, templates if any
* css
* scripts:
  * Model, protocol
  * Audio engine
  * Rendering & UI
  * Per-cube, with files
     * Model
     * UI
     * Audio impl 


## UI

### Tools, modes, actions

* [v0] New empty; Save, load from local storage or file
* [v0] Undo, redo
* [v0] Pan, zoom
* [v0] Selection (rectangle, by-element)
* [v0] Insert cubes, resize the variable-sized ones
* [v0] "Paint" with the copy of selected cube
* [v0] Erase, delete selection
* [v0] Cut, Copy, paste, Duplicate selected region
* [v0] Tile a rectangle with a copy of selected cube or region
* [v0] wire
* [v0] add/remove rows & cols
* [v0] Transpose selection
* Create a phantom, Paste as phantom, "materialize" a fantom
* Freeze (also recolors cubes in the grid by CPU consum)
* Make polyphinic
* Insert subpatch
* Save selectio as subpatch
* Diagnostic probe (multiple attachable, color-coded)


### Layout


* [v0] Main screen: the grid (of the current plane)
* [v0] Top:
  * [v0] Menu bar
  * [v0] Tool bar
    * [v0] Top-Right corner: 
      * [v0] engine on/off 
      * [v0] CPU meter
      
* [v0] Left:
  * [v0] Search box (filters everything below by name or category or description)
  * Set structure (planes)
  * Named signals
  * [v0] Cube library w. collapsable categories
  * Subpatch library w. collapsable categories; subpatch previewable as overlay on main creen on hover
  * Sample library
  * [v0] Action history
* [v0] Bottom: 
  * [v0] description of selected or hovered cube(s) or library items (hover works both in library and in grid)
  * editable properties for cubes where not everything is in cube's self UI
    * Sample display / editor
    * Recorded midi display
  * CPU percentage by selected cube(s)
  * Diagnostic graphs (osciolloscopes)

* Separate dialog window: audio/midi settings

### Look

We need to specify how to display differences in the following categories. It is necessary that those are seen at different zooms

Cubes:

* [v0] Type:  Full type name isn't visible when zoomed out
   * Note: let's discuss how to better represent the signal flow within the cube, including whether it's prossessing within the single signal domain or conversion of domains and how the extra inputs modify the flow.
* [v0] On/off: cube's brightness
* [v0] Sleeping
* [v0] Transposed

Edges:
* [v0] Color at the edge indicates signal type
* [v0] Color of the triangle indicates signal level stats
* [v0] Muted or attentuation state

Regions:
* Frozen
* Tight-feedback (autodetected)
* Phantoms
* Oversampled
* Polyphonic
* Transposed

### Help page:

We need a page with help for all the cubes as well as common concepts and signals. We can put cubes in categories there. For each cube: text description, illustration and a live, tweakable patch with an example setup, that shows the result as a sound (only one can be activated on the page at a time) + a button to copy it, to paste in the project tab. This will also double as a quick QA testing ground for new or modified cubes.

## Cubes

In some cubes will specify type of signals per input using 1-letter specs. For example, WOEO means note (Oscillation) accepted on east and note provided to west.

### Math (ALL v0)

Cubes that take arbitrary signal types, but basic semantics are for "level"

Using 

Visual: If there's 1 input or 2 input with matching types, output is colored the same as input.
* Constant: gives the knob value to W, irrespective of inputs
* Binary ops. knob gives the constant term. We need a knob UI that makes it easy to encode an exact number; maybe not a knob at all.
I'm thinking, N is off by default, knob is either in the neutral state (that equates W to E) or directly queried on insertion.
  * plus: E=W+attenuate(N)+knob
  * minus: E=W+attenuate(N)+knob
  * multiply: E=W * (attenuate(N)+knob)
  * divide: E=W / (attenuate(N)+knob)
  * rem: E=W % (attenuate(N)+knob) (float remainder, when knob+attenuate(N) is 1, acts as a frac)
  * power:  E=W ^ (attenuate(N)+knob)
  * exponent:  E= (attenuate(N)+knob) ^ W; knob=e by default
  * log:  E= log baseof(attenuate(N)+knob)  (W); knob=e by default
  * min, max E=min/max(W,N)
  * Comparator, 6 modes
  * boolean ops

* 2-port or  ^ (W0 = Bin(E0, E1))
* Multiport versions for + and *: W0 = Reduce_{sum|prod|min|max|and|or}(E0..En-1) with variable ports.
* Unary ops: simple E=f(W) for all trig functions, including inverse and hyperbolic; maybe for simple exp and ln as well; abs value, sign, trunc and frac, binary not

* Kx2: linear interpolation with x/y points set by knobs.
  * Better yet, editable on an X-Y graph


### Local routing & Mixing (all [v0])

(conduct all kinds of signals equally)

* Bends: N->E, W->S.
* Vertical, Horizontal and 4-way blockers
* Splits: N->S,E, W->S,E
* Joins: N+W->E N+W->S, N+W->E,S
* Threshold-based multiplexors: 1xK cube with K-1 knobs, in which W0=E0 if N < knob0 else E1 if N <= knob1 else ... EN
  * Same but 1input-Noutputs: activate 1 output based on the control signal, others are 0
* A similar idea as ^ but with linear interpolation
* 1xK broadcast: repeats the same signal from W0 to all E
* 1x1 mixer cube as we devised
* 1xK mixer cube with 1 knob/channel
* 2xK stereomixer (with mono channels), pan & volume knobs/channel, outputs to E0,E1
* A/B mixer: `E=knob*N + (1-knob)*W` (good for dry/wet and generic manual)


### Synth voice blocks, basic audio processing

* [v0] gain (knob+attenuated(N) in db) WAEANL
* [v0] VCA (`E=N*W*dbtogain(knob)`) WAEANL
* Oscillator parts
  * [v0]phazor: note in, wrapped phaze out; N gives sync. Otherwise the phase remains consistent (maintains the phase through note-off events). WOEONO
  * [v0]FM operator WOEONL: shifts input oscillation phase by attenuated N. 
  * [v0]free oscilator: frequency in HZ OR midi note number (selected in options) in or knob, wrapped phaze out (can act as a free LFO, but not limited to go to audio freq). attenuated W+N and the knob WLNLEO
  * [v0] waveshapers: sine, triangle (N can give shape), saw, square (N gives pulsewidth mod) WOEA(NL)
    * antialliasing
  * 2D wavetable WOEANL
* Nonlinear: WAEANL
  * [v0] hard limit at +-1
  * [v0] soft limit at +-1
  * [v0] wavefolding at +-1
  * [v0] wavewarping at +-1
  * [v0] softplus
  * Simple shaper models of various amps/analog gear (transistor, tube, tape etc.)
* Filters: WAEANL
  * [v0]1pole lp, hp
  * [v0]2pole hp, lp, bp, notch, allpass, loshelf, hishelf (2 knobs & modulation signals from North: cutoff & resonanse)
    * [v0] 4pole, 8pole?
  * [v0] differentiator
  * [v0] integrator
  * [v0] DC remover
  * more?
* Envelope:
  * [v0] WTETSRNL Kx1 Phase timer. W is interpeted as real-time ramp from the start of the trigger. Knob + attenuated(N) is phase length. For each phase a ramp `(0,1]` is send to respective N for the length of the phase. Last stage (without a knob) is sustan, sending (0,oo) at realtime speed (same ramping speed as E input). E starts a realtime ramp when the signal is OFF. This way when we put 2 those blocks in sequence, one will work as attack&sustain, the other as release stages
  * Stages: NRELWL. Each stage passes W->E through when off, same as notes. In fact, stages can be inserted into sequencers.
    * [v0] Linear stage. When N=0, W=E. When N>0, does linear interpolation from the last signal from W to the knob value
    * [v0] Constant stage.
    * [v0] Exponential stage. Similar behavior, but uses exponential (geometric) interpolation. IDK how to handle sign change.
* [v0] White noise
* [v0] Sample and hold
* [v0] Slope limiter
* Envelope follower 2x1 with attack & release rates
* Delays:
  * [v0] Single-tap delay: knob sets the delay, N input modulates. no feedback
  * Sync delay (also single-tap): N input is a timed ramp; autodetects the delay period from that.
* Convolution reverb: colvolves input signal with a given sample
* Pitch shifter (not finished the concept yet)
* Analyses: threshold-based trigger, pitch detector etc.

### Sampling

RAW ideas, not fully formed yet

There can be 2 main types of sample players or at least the playhead control:
* Plays the whole sound as input goes from 0 to 1 ()
* Plays with real time, input playhead is number of seconds in

* Also an idea: Kx1 sampler, each N input plays 1 part of the sample w. internal markers.

In all cases we need some sort of simple sample viewer and editor so that we can set start&end times within the sample and see the playhead. This can be in the inspector.

Also, sample cubes could be self-sufficient sequencer steps.

Obviously, cubes for repeated sample should share the sample memory
Need to think how sample warping is gonna work

Sample blocks need to be convertible to one-another, without changing the sample
Also need to figure out, how to do audio recording, including in-sync, comping, etc.

### Sequencing, time manipulation

Sequencer building blocks:
* [v0] Multistep sequencer (WRERSRNR): Kx1: as W goes 0 to 1, each of the steps sends its `(0,1]` ramp S
  * [v0] option to trigger 1 step per input ramp
  * [v0] Nk nonzero ramp signal passes throuhg to kth step, passing the ramp through. An option can change whether this mutes other steps or they keep playing.
* Scene sequencer. Each step has a duration (in input ramps), and upon selection or signal from N, loops that one, muting other ones.
* Sequencer clips. All are Kx1 WxExNR, where X are different signals. All are editable and recordable versions of respective signals. When armed, the clip records and passes through the signal, otherwise plays it back. The editors are in the bottom inspector; contents of the clip are displayed in the cube itself. All clips except audio can record in low time resolution and "vectorize" the linear timeranges afterwards. All clips can access previously recorded material. 
  * [v0] Note: single-voice note clip. Editable as either score or piano roll. Since single-voice, bends, portamentos, vibratos fit in well.
  * [v0] Ramp: an encoded rhythm. Each "note" by default is a ramp 0..1 of variable length. For each we can drag start and end of the line to any intermediate value (a grid is still nice). We can also allow nonlinear "bending" points on the curve.
  * [v0] Time clip - very similar, but each note by default goes from 0 to the note duration. Same, by moving the ends or the middle we can accelerate, slowdown, reverse the time or bend it nonlinearly.
    * we need some sort of conversion between ramp and time clips. There's a natural way, but Idk what to do with ramp values above 1/below 0.
  * [v0] Level clip - basically an automation curve. Line/curve segment editor. No hard limits on the value.  
  * Audio clip. Should be convertable to different sample cubes with the same sample.
  * Chord clip
  * Midi clip
* [v0] Single step-"notes" are in fact single-note clips.
* Possibly: special portal step: when the step is active, sends a ramp through a portal (usually to activate a subsequence). Named, non-low latency portals only.
* Need to figure out how to record&overdub live midi or note stream on the grid


### Time Manipulation, conversion

* Ramp2Ramp (WRER):
  * [v0] Ramp scaler, K:N. Both numbers are "draggable" like knobs
  * [v0] Non-linear ramp translator. Basically the same editor as ramp clip, c convertible to one-another
* Time2Time (WTET):
  * [v0] Time offset
  * [v0] Time scaling (by real number)
  * [v0] Time reverse (with offset)
  * [v0] Non-linear translator. Basically the time clip editor but with time input on E

Converters:
* [v0] RT to ramp (WRET): each K seconds of the realtime signal are converted to 0..1 ramp. Switchable behavior when out of range: continue, clamp, wrap, fold.
* [v0] Ramp to RT(WTER): whenever there's a non-zero signal, a RT ramp is output. Switchable behavior when out of range: continue, clamp, wrap, fold.
* [v0] Note to RT (WOET): Converts a pitched note to a scaled RT. For pitched sample playback has "key tracking" param: at 0 doesn't depend on pitch, at 1 - factor of 2/octave, etc.
* [v0] RT to Note, with root note & keytracking (inverse of the above)

* [v0] Transport. Nothing on ET, outputing time of the track. Buttons: play, stop, pause draggable time "knob"
* [v0] beat clock from given BPM, WTER. Has Beat and Bar outputs, 1x2

### Communication/Portals

* Bus portals (feedback not allowed, work across planes):
  * send to named & color-coded bus (multiple sends to the same one add)
  * return from a named/color-coded bus
* Bus portals with allowed feedback. Delay exactly 1 buffer. Can be part of otherwise 0-delay loop
* Local delay compensation: delays exactly 1 buffer (so that we can build circuits that adapt to buffer size & SR change)
* Patch points within the same plane, more like wires (only connect 1 to 1, no feedback)
* Patch points for tight feedback: configurable number of samples of delay
* Local per-sample delay, can be part of otherwise 0-delay loop

### IO

* [v0] Audio input (1xK, per channel)
* [v0] Audio output (1xK, per channel)
* Midi input (selectable device)
* Midi output (selectable device)
* [v0] Key-controlled midi keyboard, ableton style

### Utility

* Preset manager
* Automation manager
* Midi/key mapping (idk, if solve it with cubes or layers)

### Interface/visualisation

* Sample player needs a display
* Oscioloscope, XY, with triggered reset
  * Interesting also when X is some sort of ramp
* Synchronous multichannel timeline analyzer
* Spectrum analyzer, spectrogram
* Frequency response analysis (for things like graphic EQ). Between 2 inputs (before and after processing) I can see variations
  * Static graph analysis, for cases where all nodes between B and A are linear
  * Dynamic: measure spectrum on input & output, display momentary ratio per freq bin
  * Possibly also phase response analysis
* Some sort of display for envelopes? not sure how t will work.

### Controls

* Fader: level
* XY-pad
* Trigger pad (ramp and real-time input)


### MIDI

MIDI -> internal signals:
* Channel splitter: Input from N, selected channel goes to E, rest to S (the rest are omni model, ignoring channel). Learn function
* Voice splitter: 1xK cube. Input from W, voices to E_j. Note & aftertouch are split by voice, the rest is broadcasted
* Voice splitter for polyphinic regions
* Note decoder, midi on W, E=note (pitch + on/off), S=velocity scaled 0 to 1 (monophonic)
* Single note decoder (output RT on this note + velocity, pass the rest through - e.g. for midi-controlled drums)
* Poly aftertouch decoder, 0..1; note is auxilary output
* Control value decoder, 0..1, learnable
* Pitch bend decoder, -1..1
* Program change decoder
* Midi sync: outputs beat ramp and a continuous song position

internal signals -> MIDI - analogous. For continuous signal converters, we can ratelimit messages, for instance 1/audio engine iteration:
* Note: get note from W, velocity from N (or default value when not connected)
* Control: maps W to a given CC whenever the signal changes
* Poly aftertouch: value from E
* Pitch bend
* Program change (integer input)
* Channel assigner (by default generators output chan 0)
* Sync out: from a beat ramp; maybe an additional position cube
* Mixer: either 1x1 (mix E and N, output S) or 1xK. Actually sequences messages from multiple inputs, with a round-robin priority (mixer can output > 1 message per engine step; actually, up to 1 for every sample. On overflow, keep the queue)
* Midi panic button


### Notes


* [v0] Note to note number WOEL
* [v0] Note to frequency WOEL
* [v0] Note slope limiter/portamento WOEONL: note in/note out, 0 are always 0, but slope limit is for note pitch (basically the diff of the signal)
* [v0] Transpose: WOEONL
* [v0] Note length: WOEONL, bring note length to fixed length in seconds. A flag specifies to trigger the fixed length when the note switches off, elongating each note by a fixed length
* [v0] Legato: WOEO keeps the laast note tunning until a new one comes in

* Multiple notes to chord
* Midi to chord
* Chord to scale (heuristically, 1-note -> major, minor third -> minor etc.)
* Filter notes to scale
* Quantize notes to scale
* Scale step
* Chord step

### Polyphony

## Library

* [v0] Cubes, by category
* [v0] Examples per cube
* Library subpatches by category
  * Each patch potentially versioned
* Personal subpatches



