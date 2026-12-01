// Tests for the 'oscillators' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('oscillators/sine: sin(2πW), 0 stays 0', () => {
  const r = runCube('oscillators/sine', { inputs: { W0: i => (i < 100 ? 0 : 0.25) } });
  approx(r.E[0][50], 0, 0, 'off');
  approx(r.E[0][200], 1, 1e-12, 'quarter phase');
});
