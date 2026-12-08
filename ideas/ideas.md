# Unsorted ideas/future features

## Model (aka grid: logical & saveable state)

* [v0] Cube on/bypass can have different meaning depending on cube
* Multiple planes, talking through portals
  * Short-circuit portals (single-sample delays) allowed only within 1 plane
  * Planes can run on different CPU cores
* Frozen regions (rect or unspecified)
* Phantoms
* Polyphonic regions
* [v0] Action history
* Cubes can swap inputs, outputs or both - at least for 1x1 cubes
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

* Ramp
* Real-time
* Note: off = 0, on = unwrapped phase, starting above 1 (OR should we make note signals wrapped by default?)
* Gate + velocity: 0 = off, `(0:1]` - on with velocity
* Audio
* Chord/: bitmap of on notes
* Midi: 2 or 3 minor bytes in the 32; message is transmitted once, 0 is silence
* Generic control (modulation): mostly -1..1, but can take arbitrary
* Integer: for routing, preset selection etc.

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
* wire
* add/remove rows & cols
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
* [v0] Type: cube color matches category, display symbol if there's space. Full type name isn't visible when zoomed out
* [v0] On/off: cube's brightness
* [v0] Sleeping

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



## Cubes

### Math (ALL v0)

Cubes that take arbitrary signal types.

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
* Kx3: same thing with


### Local routing & Mixing (all [v0])

* All combinations of through-routing: WE, WS, NE, NS & combinations.
  * Bypass means breaking of connections
* Threshold-based multiplexors: 1xK cube with K-1 knobs, in which W0=E0 if N < knob0 else E1 if N <= knob1 else ... EN
  * Same but 1input-Noutputs: activate 1 output based on the control signal, others are 0
* A similar idea as ^ but with linear interpolation
* 1xK broadcast: repeats the same signal from W0 to all E
* 1x1 mixer cube as we devised
* 1xK mixer cube with 1 knob/channel
* 2xK stereomixer (with mono channels), pan & volume knobs/channel, outputs to E0,E1
* A/B mixer: `E=knob*N + (1-knob)*W` (good for dry/wet and generic manual)


### Synth voice blocks, basic audio processing

* [v0]gain (knob+attenuated(N) in db)
* Oscillator parts
  * [v0]phazor: note in, wrapped phaze out; N gives sync
  * [v0]oscilator: frequency in HZ in or knob, wrapped phaze out (can act as a free LFO, but not limited to go to audio freq)
  * [v0]waveshapers: sine, triangle (N can give ), saw, square (N gives pulsewidth mod)
    * antialliasing
  * 2D wavetable
* Nonlinear:
  * [v0] hard limit at +-1
  * [v0] soft limit at +-1
  * [v0] wavefolding at +-1
  * [v0] wavewarping at +-1
  * [v0] softplus
  * Bit crusher
* Filters:
  * [v0]1pole lp, hp
  * [v0]2pole hp, lp, bp, notch, allpass, loshelf, hishelf (2 knobs & modulation signals from North: cutoff & resonanse)
    * [v0] 4pole, 8pole?
  * [v0] differentiator
  * [v0] integrator
  * [v0] DC remover
  * more?
* Envelope:
  * [v0] Kx1 Phase timer. W is interpeted as real-time ramp from the start of the trigger. Knob + attenuated(N) is phase length. For each phase a ramp `(0,1]` is send to respective N for the length of the phase. Last stage (without a knob) is sustan, sending (0,oo) at realtime speed (same ramping speed as E input). E starts a realtime ramp when the signal is OFF. This way when we put 2 those blocks in sequence, one will work as attack&sustain, the other as release stages
  * [v0] Linear stage. When N=0, W=E. When N>0, does linear interpolation from the last signal from W to the knob value
  * [v0] Exponential stage. Similar behavior, but uses exponential (geometric) interpolation. IDK how to handle sign change.
* [v0] White noise
* [v0] Sample and hold
* [v0] Slope limiter
* [v0] Note slope limiter/portamento: note in/note out, 0 are always 0, but slope limit is for note pitch (basically the diff of the signal)
* Envelope follower 2x1 with attack & release rates
* Delays:
  * [v0] Single-tap delay: knob sets the delay, N input modulates. no feedback
  * Sync delay (also single-tap): N input is a timed ramp; autodetects the delay period from that.
* Convolution reverb: colvolves input signal with a given sample
* Pitch shifter (not finished the concept yet)
* Analyses: threshold-based trigger, pitch detector etc.
* Sample reducer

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
* [v0] Multistep sequencer: Kx1: as E goes 0 to 1, each of the steps sends its `(0,1]` ramp S
  * [v0] knobs & N control signals per-step specifying relative lengths of the step. turning down to 0 means skipping the step
  * [v0] different version of control signals: Nk nonzero signal triggers kth step, immediately or grid-synced to the E input
* [v0] Note step: when N makes a ramp, sends a note signal to E, otherwise patches W to E. Can be stretched to Kx1 for node length (note ramp doesn't reset during the run)
  * [v0] double, triple, quadruple notes, repeated within step (so we can play repeated shorter notes within the same grid)
* [v0] Ramp step: also stretchable to N steps; does 1 ramp over its full duration
  * [v0] cube for multiple ramps per step, configurable multiplier
  * annother variation of the above: nonlinear ramps that go from 0 to 1 but with configurable convex/concave curve
* [v0] Real-time step (for things like sampled drums): for its duration it outputs real-time step; possibly with configurable multiplier
  * [v0] also stretched and multiplied configurations
* Possibly: special portal step: when the step is active, sends a ramp through a portal (usually to activate a subsequence). Named, non-low latency portals only.
* Another thing: notes need an offset within the sequenced
* Need to figure out how to record&overdub live midi or note stream on the grid


Time&note signal manipulation:
* [v0] Ramp multiplier (gets 1 ramp, returns it repeated K times , K times faster)
* [v0] Ramp divider: for each K ramped steps returns 1 step (like converting beats to bars)
* [v0] RT to ramp: each K seconds of the realtime signal are converted to 0..1 ramp
* [v0] Ramp to RT: whenever there's a non-zero signal, a RT ramp is output
* [v0] Note to RT: Converts a pitched note to a scaled RT with scale being 1 at root note. For pitched sample playback
* [v0] RT to Note, with root note (inverse of the above)
* [v0] beat clock from given BPM
* [v0] repeated Ramp to monotonous (but resets on 0, oposite of phasor)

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

### Audio per-frame analysis (like STFT)
TODO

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


### Notes, Scales & chords

* [v0] Note to MIDI note number
* [v0] Note to frequency
* Note number to note (phazor)
* Note numbers to chord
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
* Library subpatches by category
  * Each patch potentially versioned
* Personal subpatches



