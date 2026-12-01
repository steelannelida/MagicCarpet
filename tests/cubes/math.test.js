// Tests for the 'math' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('math/plus: E = W + N + knob, N off by default', () => {
  const r = runCube('math/plus', { knobs: [0.5], inputs: { W0: constant(1), N0: constant(10) } });
  approx(r.E[0][600], 1.5, 1e-9, 'N disabled by default');
  const r2 = runCube('math/plus', { knobs: [0.5], inputs: { W0: constant(1), N0: constant(10) }, settings: { N0: { gain: 0.5, enabled: true } } });
  approx(r2.E[0][600], 6.5, 1e-9, 'N enabled with gain');
});
