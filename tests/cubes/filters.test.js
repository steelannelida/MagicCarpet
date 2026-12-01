// Tests for the 'filters' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const SR = 48000;
const sine = f => i => Math.sin(2 * Math.PI * f * i / SR);
// RMS of the second half of E0 for a sine input (input RMS is 0.7071)
const gainAt = (type, f, o = {}) => {
  const n = o.n || 4096, r = runCube(type, { n, inputs: { W0: sine(f), ...(o.inputs || {}) }, knobs: o.knobs, params: o.params });
  let s = 0; const e = r.E[0]; for (let i = n >> 1; i < n; i++) s += e[i] * e[i];
  finiteAll(e);
  return Math.sqrt(s / (n >> 1)) / Math.SQRT1_2;
};

test('filters/onepole: lowpass attenuates above the cutoff, -3 dB at cutoff', () => {
  approx(gainAt('filters/onepole', 100), 1, 0.01, 'passband');
  approx(gainAt('filters/onepole', 1000), Math.SQRT1_2, 0.03, 'cutoff');
  assert(gainAt('filters/onepole', 10000) < 0.15, 'stopband');
  const dc = runCube('filters/onepole', { inputs: { W0: constant(1) }, n: 4096 });
  approx(dc.E[0][4095], 1, 1e-6, 'DC gain');
});

test('filters/onepole: highpass blocks DC and passes highs', () => {
  const p = { mode: 'highpass' };
  approx(gainAt('filters/onepole', 10000, { params: p }), 1, 0.05, 'passband');
  assert(gainAt('filters/onepole', 100, { params: p }) < 0.15, 'stopband');
  approx(runCube('filters/onepole', { params: p, inputs: { W0: constant(1) }, n: 4096 }).E[0][4095], 0, 1e-6, 'DC');
});

test('filters/onepole: N adds octaves, extreme knobs stay finite', () => {
  const a = gainAt('filters/onepole', 4000, { knobs: [1000] }), b = gainAt('filters/onepole', 4000, { knobs: [1000], inputs: { N0: constant(2) } });
  assert(b > a * 2, 'two octaves up passes more');
  for (const k of [10, 20000]) for (const N of [-20, 20]) finiteAll(runCube('filters/onepole', { knobs: [k], inputs: { W0: sine(5000), N0: constant(N) }, n: 1024 }).E[0]);
});
