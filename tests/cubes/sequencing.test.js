// Tests for the 'sequencing' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('sequencing/sequencer: equal steps get equal shares of the cycle', () => {
  const period = 800, r = runCube('sequencing/sequencer', { w: 4, inputs: { W0: ramp(period) }, n: 1600 });
  // sample 150 of the cycle: position 151/800 -> step 0 (0..200], local 151/200
  approx(r.S[0][150], 151 / 200, 1e-9, 'step 0 local');
  assert(r.S[1][150] === 0 && r.S[3][150] === 0, 'others silent');
  approx(r.S[2][450], (451 - 400) / 200, 1e-9, 'step 2 local');
  approx(r.S[3][799], 1, 1e-9, 'last step ends at 1');
  approx(r.E[0][450], 451 / 800, 1e-12, 'E passes W');
});

test('sequencing/sequencer: lengths are relative and 0 skips', () => {
  const r = runCube('sequencing/sequencer', { w: 3, knobs: [1, 0, 3], inputs: { W0: ramp(400) }, n: 400 });
  // total 4: step 0 = (0,100], step 1 skipped, step 2 = (100,400]
  assert(r.S[0][50] > 0 && r.S[1][50] === 0, 'step 0 first');
  for (let i = 0; i < 400; i++) assert(r.S[1][i] === 0, 'step 1 never plays');
  approx(r.S[2][249], (250 - 100) / 300, 1e-9, 'step 2 local');
});

test('sequencing/sequencer: idle when W is 0, silent when off', () => {
  const r = runCube('sequencing/sequencer', { inputs: { W0: constant(0) } });
  for (const s of r.S) assert(s.every(v => v === 0), 'idle');
  const off = runCube('sequencing/sequencer', { on: false, inputs: { W0: ramp(400) } });
  for (const s of off.S) assert(s.every(v => v === 0), 'off');
});
