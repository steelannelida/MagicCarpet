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
