# Unsorted ideas/future features

## Model (aka grid: logical & saveable state)

* Cube on/bypass can have different meaning depending on cube
* Feedback: if detected on portal insertion, this portal becomes delayed; if on regular adjacent connection, the first portal(s) upstream.
  * The status of feedback portal is visible; we can add delay to a portal, or remove but only if the graph invariant allows it.
* Multiple planes, talking through portals
  * Short-circuit portals (single-sample delays) allowed only within 1 plane
  * Planes can run on different CPU cores
* Frozen regions (rect or unspecified)
* Phantoms
* Polyphonic regions
* Action history
* Cubes can swap inputs, outputs or both - at least for 1x1 cubes; for larger cubes we can transpose the whole thing.
* Dashboards
* Presets for subregions or planes
  * Application after layout/routing changes?
  * Or the cubes/routing within the region is also remembered
  * Preset manager is another cube. Its state is the current preset number
 


### Where do the projects live

* Local storage
* Save/load local files
* JSON internal format
* Eventually server-side: private or public,

### Samples and other resources

* Upload (verify CC license, or maybe a partner website?)
* Adding by link to the library

### Cube spec:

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


### Signals

* Ramp
* Real-time
* Note: off = 0, on = unwrapped phase, starting above 1
* Gate + velocity: 0 = off, `(0:1]` - on with velocity
* Audio
* Chord/: bitmap of on notes
* Midi: 2 or 3 minor bytes in the 32; message is transmitted once, 0 is silence
* Generic control (modulation): mostly -1..1, but can take arbitrary
* Integer: for routing, preset selection etc.

## Engine



## UI

### Layout

### Look

We need to specify how to display differences in the following categories. It is necessary that those are seen at different zooms

Cubes:
* Type: cube color matches category, display symbol if there's space. Full type name isn't visible when zoomed out
* On/off: cube's brightness


Edges:
* Color at the edge indicates signal type
* Color of the triangle indicates signal level stats
* Muted or attentuation state

### Navigation

### Tools/Operations


## Cubes

### Math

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

### Local routing & Mixing

* All combinations of through-routing: WE, WS, NE, NS, WS+NE, WE+NS, "Connected": E=S=(N+W). 
  * Bypass means breaking of connections
* Threshold-based multiplexors: 1xN cube with N-1 knobs, in which W0=E0 if N < knob0 else E1 if N <= knob1 else ... EN
  * Same but 1input-Noutputs: activate 1 output based on the control signal, others are 0
* A similar idea as ^ but with linear interpolation
* 1xN broadcast: repeats the same signal from W0 to all E
* 1x1 mixer cube as we devised
* 1xN mixer cube with 1 knob/channel
* 2xN stereomixer (with mono channels), pan & volume knobs/channel, outputs to E0,E1
* A/B mixer: `E=knob*N + (1-knob)*W` (good for dry/wet and generic manual)


### Synth voice blocks, basic audio processing

* gain (knob+attenuated(N) in db)
* Oscillator parts
  * phazor: note in, wrapped phaze out; N gives sync
  * oscilator: frequency in HZ in or knob, wrapped phaze out (can act as a free LFO, but not limited to go to audio freq)
  * waveshapers: sine, triangle (N can give ), saw, square (N gives pulsewidth mod)
    * antialliasing
  * 2D wavetable
* Nonlinear:
  * hard limit at +-1
  * soft limit at +-1
  * wavefolding at +-1
  * wavewarping at +-1
  * softplus
  * more?
* Filters:
  * 1pole lp, hp
  * 2pole, 4pole hp, lp, bp, notch, allpass, loshelf, hishelf (2 knobs & modulation signals from North: cutoff & resonanse)
  * differentiator
  * integrator
  * DC remover
  * more?
* Envelope:
  * Nx1 Phase timer. W is interpeted as real-time ramp from the start of the trigger. Knob + attenuated(N) is phase length. For each phase a ramp `(0,1]` is send to respective N for the length of the phase. Last stage (without a knob) is sustan, sending (0,oo) at realtime speed (same ramping speed as E input). E starts a realtime ramp when the signal is OFF. This way when we put 2 those blocks in sequence, one will work as attack&sustain, the other as release stages
  * Linear stage. When N=0, W=E. When N>0, does linear interpolation from the last signal from W to the knob value
  * Exponential stage. Similar behavior, but uses exponential (geometric) interpolation. IDK how to handle sign change.
* White noise
* Sample and hold
* Slope limiter
* Envelope follower 2x1 with attack & release rates

### Sampling

### Audio processing

### Sequencing, time manipulation

### Communication/Portals

### IO

### Interface/visualisation

### MIDI

### Note operations

### Conversion

### Polyphony

## Library



## How do we implement?


