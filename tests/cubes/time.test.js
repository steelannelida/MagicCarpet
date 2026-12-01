// Tests for the 'time' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const sr48 = 48000;
test('time/clock: one ramp per beat, first sample is one increment', () => {
  const r = runCube('time/clock', { knobs: [120], n: 48000 });
  const inc = 2 / sr48;
  approx(r.E[0][0], inc, 1e-12, 'first sample');
  let drops = 0;
  for (let i = 1; i < r.E[0].length; i++) { assert(r.E[0][i] > 0 && r.E[0][i] <= 1, 'in (0,1]'); if (r.E[0][i] < r.E[0][i - 1]) drops++; }
  assert(drops === 1 || drops === 2, 'two beats in a second, drops ' + drops);
});

test('time/clock: N0 adds BPM; off stops and resets', () => {
  const r = runCube('time/clock', { knobs: [60], inputs: { N0: constant(60) }, n: 256 });
  approx(r.E[0][0], 2 / sr48, 1e-12, '60 + 60 BPM');
  const off = runCube('time/clock', { on: false, n: 256 });
  assert(off.E[0].every(v => v === 0), 'off is 0');
});
