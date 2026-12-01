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

test('utility/slew: moves at most rate per second toward W', () => {
  const r = runCube('utility/slew', { knobs: [480], inputs: { W0: i => (i < 400 ? 1 : -1) }, n: 800 });
  approx(r.E[0][0], 0.01, 1e-12, 'one step per sample');
  approx(r.E[0][49], 0.5, 1e-9, 'ramps up');
  approx(r.E[0][99], 1, 1e-12, 'reaches W and stops');
  approx(r.E[0][399], 1, 1e-12, 'holds');
  approx(r.E[0][400], 0.99, 1e-9, 'ramps down');
  approx(r.E[0][799], -1, 1e-9, 'reaches the new level');
  const f = runCube('utility/slew', { knobs: [100000], inputs: { W0: constant(0.5) }, n: 50 });
  approx(f.E[0][3], 0.5, 1e-12, 'fast rate is immediate');
});

test('utility/delay: delays by the time knob, interpolates, N adds seconds', () => {
  const imp = i => (i === 100 ? 1 : 0);
  const r = runCube('utility/delay', { knobs: [0.01], inputs: { W0: imp }, n: 1024 });
  approx(r.E[0][580], 1, 1e-12, 'impulse 480 samples later');
  assert(r.E[0].every((v, i) => i === 580 || v === 0), 'single tap, no feedback');
  const f = runCube('utility/delay', { knobs: [0.01], inputs: { W0: imp, N0: constant(0.5 / 48000) }, settings: { N0: { gain: 1, enabled: true } }, n: 1024 });
  approx(f.E[0][580], 0.5, 1e-9, 'fractional delay interpolates');
  approx(f.E[0][581], 0.5, 1e-9, 'fractional delay interpolates');
  const l = runCube('utility/delay', { knobs: [4], inputs: { W0: imp }, n: 200000 });
  approx(l.E[0][100 + 192000], 1, 1e-12, 'long delay');
  assert(runCube('utility/delay', { on: false, inputs: { W0: constant(0.7) }, n: 100 }).E[0][50] === 0.7, 'off passes W');
});
