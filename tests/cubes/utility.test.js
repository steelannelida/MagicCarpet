// Tests for the 'utility' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('utility/noise: bounded, zero-mean, scaled by level', () => {
  const r = runCube('utility/noise', { n: 20000 });
  let s = 0, mx = 0; for (const v of r.E[0]) { s += v; mx = Math.max(mx, Math.abs(v)); }
  assert(mx <= 1 && mx > 0.9, 'range about -1..1');
  assert(Math.abs(s / 20000) < 0.03, 'zero mean');
  const h = runCube('utility/noise', { knobs: [0.25], n: 5000 });
  assert(h.E[0].every(v => Math.abs(v) <= 0.25), 'level scales');
  assert(runCube('utility/noise', { knobs: [0], n: 500 }).E[0].every(v => v === 0), 'level 0 is silent');
  assert(runCube('utility/noise', { on: false, n: 500 }).E[0].every(v => v === 0), 'off is silent');
});

test('utility/samplehold: samples W on each trigger of N, starts at 0', () => {
  const pulse = (a, b) => i => (i >= a && i < a + b ? (i - a + 1) / b : 0);
  const r = runCube('utility/samplehold', { inputs: { W0: i => i / 1000, N0: i => pulse(100, 50)(i) || pulse(300, 50)(i) }, n: 600 });
  assert(r.E[0][99] === 0, '0 initially');
  approx(r.E[0][100], 0.1, 1e-12, 'samples on trigger');
  approx(r.E[0][299], 0.1, 1e-12, 'holds');
  approx(r.E[0][300], 0.3, 1e-12, 'next trigger');
  approx(r.E[0][599], 0.3, 1e-12, 'holds to the end');
  approx(r.S[0][320], 21 / 50, 1e-12, 'N passes to S');
});
