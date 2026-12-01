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
