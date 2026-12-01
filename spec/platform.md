# Platform

## Packaging

- Plain JavaScript ES modules, no build step. Serve the repository root with any static server (`python3 -m http.server`) and open `index.html`. GitHub Pages works as is. `file://` does not (modules).
- See [layout.md](layout.md) for the source tree.

## Power

- The audio engine is off until the user presses ENGINE. The first press creates the AudioContext and the worklet; later presses suspend and resume it, keeping all state.
- Audio input asks for the microphone only when the project contains an audio input cube.
- There is no transport; play and stop belong to clock cubes.

## Browsers

- Developed and tested in Chrome on macOS. Other browsers are untested.
