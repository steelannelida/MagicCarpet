// Tests for the 'io' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('io/out: rows go left/right with gain, W passes to E', () => {
  const r = runCube('io/out', { h: 3, knobs: [0, -6.0206, 0], inputs: { W0: constant(0.5), W1: constant(0.5), W2: constant(0.25) }, n: 128 });
  approx(r.out[0][100], 0.75, 1e-9, 'rows 0 and 2 sum on the left');
  approx(r.out[1][100], 0.25, 1e-3, 'row 1 at -6 dB on the right');
  approx(r.E[1][100], 0.5, 0, 'W passes');
  const off = runCube('io/out', { on: false, inputs: { W0: constant(0.5), W1: constant(0.5) }, n: 128 });
  assert(off.out[0].every(v => v === 0) && off.out[1].every(v => v === 0), 'off is silent');
  approx(off.E[0][5], 0.5, 0, 'off passes W');
  const mute = runCube('io/out', { knobs: [-60, -60], inputs: { W0: constant(1) }, n: 512 });
  assert(mute.out[0].slice(256).every(v => v === 0), '-60 dB is silent');
});

test('io/audio-in: channels times gain, missing channel is 0', () => {
  const ch = new Float32Array(256).fill(0.5);
  const r = runCube('io/audio-in', { h: 2, knobs: [0, 0], inBus: [ch], n: 256 });
  approx(r.E[0][100], 0.5, 1e-6, 'channel 0');
  assert(r.E[1].every(v => v === 0), 'missing channel');
  const g = runCube('io/audio-in', { h: 1, knobs: [-6.0206], inBus: [ch], n: 1024 });
  approx(g.E[0][255], 0.25, 1e-3, 'gain -6 dB');
});

test('io/keyboard: note and gate follow the held key, newest wins', () => {
  const ev = (t, type, note, vel = 0.8) => [t, { type, note, vel }];
  const r = runCube('io/keyboard', { events: [ev(0, 'on', 69), ev(512, 'on', 81, 0.5), ev(768, 'off', 81)], n: 1280 });
  approx(r.E[0][0], 440 / 48000, 1e-9, 'first sample is one increment');
  approx(r.E[0][300] - r.E[0][299], 440 / 48000, 1e-9, 'A4');
  approx(r.S[0][300], 0.8, 1e-9, 'velocity');
  approx(r.E[0][600] - r.E[0][599], 880 / 48000, 1e-9, 'A5 on top');
  approx(r.S[0][600], 0.5, 1e-9, 'its velocity');
  approx(r.E[0][900] - r.E[0][899], 440 / 48000, 1e-9, 'falls back to A4');
  assert(r.E[0].every(v => v >= 0 && v <= 1), 'in range');
});

test('io/keyboard: silent when nothing is held; transpose; off', () => {
  const r = runCube('io/keyboard', { knobs: [12], events: [[0, { type: 'on', note: 57, vel: 1 }], [400, { type: 'off', note: 57, vel: 0 }]], n: 800 });
  approx(r.E[0][100] - r.E[0][99], 220 * 2 / 48000, 1e-9, 'transposed up an octave');
  approx(r.E[0][0], 440 / 48000, 1e-9, 'first sample');
  assert(r.E[0][600] === 0 && r.S[0][600] === 0, 'released');
  const off = runCube('io/keyboard', { on: false, events: [[0, { type: 'on', note: 60, vel: 1 }]], n: 256 });
  assert(off.E[0].every(v => v === 0) && off.S[0].every(v => v === 0), 'off');
});
