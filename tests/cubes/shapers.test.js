// Tests for the 'shapers' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const sh = (type, x, o = {}) => runCube(type, { inputs: { W0: constant(x), ...(o.inputs || {}) }, knobs: o.knobs, n: 256 }).E[0][255];

test('shapers/hardclip: clamps to ±1, drive in dB', () => {
  approx(sh('shapers/hardclip', 0.5), 0.5, 1e-12);
  approx(sh('shapers/hardclip', 3), 1, 0);
  approx(sh('shapers/hardclip', -3), -1, 0);
  approx(sh('shapers/hardclip', 0.1, { knobs: [20] }), 1, 1e-9, '+20 dB = x10');
  approx(sh('shapers/hardclip', 0.5, { knobs: [-24] }), 0.5 * Math.pow(10, -24 / 20), 1e-9, '-24 dB is a real gain');
  approx(sh('shapers/hardclip', 0.1, { inputs: { N0: constant(20) } }), 1, 1e-9, 'N adds dB');
});

test('shapers/softclip: tanh', () => {
  approx(sh('shapers/softclip', 0.5), Math.tanh(0.5), 1e-12);
  approx(sh('shapers/softclip', -100), -1, 1e-12);
  approx(sh('shapers/softclip', 0.5, { knobs: [6.0206] }), Math.tanh(1), 1e-4, '+6 dB');
});

test('shapers/fold: reflects at ±1', () => {
  const f = x => sh('shapers/fold', x);
  approx(f(0), 0); approx(f(0.5), 0.5); approx(f(1), 1); approx(f(1.5), 0.5); approx(f(2), 0); approx(f(3), -1);
  approx(f(-1.5), -0.5); approx(f(-3), 1); approx(f(5), 1);
});

test('shapers/wrap: wraps at ±1', () => {
  const f = x => sh('shapers/wrap', x);
  approx(f(0), 0); approx(f(0.5), 0.5); approx(f(1.5), -0.5); approx(f(-1.5), 0.5); approx(f(2.5), 0.5); approx(f(-1), -1);
});

test('shapers/softplus: ln(1+e^x), stable', () => {
  approx(sh('shapers/softplus', 0), Math.LN2, 1e-12);
  approx(sh('shapers/softplus', 2), Math.log(1 + Math.exp(2)), 1e-12);
  approx(sh('shapers/softplus', -50), 0, 1e-20);
  approx(sh('shapers/softplus', 1e6, { knobs: [48] }), 1e6 * Math.pow(10, 48 / 20), 1e-3 * 1e8, 'no overflow');
});
