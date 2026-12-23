// Tests for the 'envelopes' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const sr = 48000;
const rtOn = (a, b) => i => (i >= a && i < b ? (i - a + 1) / sr : 0);

test('envelopes/timer: phases play in order, then sustain approaches 1', () => {
  const r = runCube('envelopes/timer', { w: 3, knobs: [0.01, 0.02], inputs: { W0: rtOn(10, 3000) }, n: 3200 });
  approx(r.S[0][10 + 239], 0.5, 1e-9, 'phase 0 halfway');
  approx(r.S[0][10 + 479], 1, 1e-9, 'phase 0 ends at 1');
  assert(r.S[1][10 + 479] === 0 && r.S[0][10 + 480] === 0, 'exactly one phase at a time');
  approx(r.S[1][10 + 479 + 480], 0.5, 1e-9, 'phase 1 halfway');
  approx(r.S[2][10 + 1439 + 481], 1 - Math.exp(-481 / sr), 1e-9, 'sustain = 1 − e^−t');
  assert(r.S[2][10 + 1000] === 0 && r.S[0][5] === 0 && r.S[2][5] === 0, 'sustain 0 before it starts, all 0 while idle');
  assert(r.S[0][3100] === 0 && r.S[2][3100] === 0, 'all 0 after release');
});

test('envelopes/timer: E0 is the time since release, 0 before and after re-trigger', () => {
  const r = runCube('envelopes/timer', { knobs: [0.01, 0.01], inputs: { W0: i => (i >= 10 && i < 300) || i >= 1000 ? 1e-3 : 0 }, n: 1200 });
  assert(r.E[0][299] === 0 && r.E[0][5] === 0, 'no release yet');
  approx(r.E[0][300], 1 / sr, 1e-12, 'first release sample');
  approx(r.E[0][399], 100 / sr, 1e-12, 'counts up');
  approx(r.E[0][999], 700 / sr, 1e-12, 'keeps counting while off');
  assert(r.E[0][1000] === 0, 'turns off when W comes back');
});

test('envelopes/timer: N adds seconds, zero-length phases never play', () => {
  const r = runCube('envelopes/timer', { w: 3, knobs: [0, 0.02], inputs: { W0: rtOn(0, 2000), N1: constant(0.01) }, settings: { N1: { gain: 1, enabled: true } }, n: 2000 });
  assert(r.S[0].every(v => v === 0), 'zero-length phase silent');
  approx(r.S[1][1439], 1, 1e-9, 'phase 1 lasts 0.03 s with N1');
  const neg = runCube('envelopes/timer', { w: 2, knobs: [0.01], inputs: { W0: rtOn(0, 600), N0: constant(-1) }, settings: { N0: { gain: 1, enabled: true } }, n: 600 });
  assert(neg.S[0].every(v => v === 0), 'negative total clamps to 0');
  approx(neg.S[1][99], 1 - Math.exp(-100 / sr), 1e-12, 'sustain starts at once');
  const long = runCube('envelopes/timer', { w: 2, knobs: [0.001], inputs: { W0: i => (i + 1) * 0.01 }, n: 2000 });
  assert(long.S[1].slice(1).every((v, i) => v > 0 && v < 1 && v >= long.S[1][i]), 'sustain rises inside (0,1)');
});

test('envelopes/linear: passes W, then glides from the previous level to the target', () => {
  // the stage on the left stops (W -> 0) exactly when this stage's ramp starts, across a block boundary
  const r = runCube('envelopes/linear', { knobs: [1], inputs: { W0: i => (i < 128 ? 0.3 : 0), N0: i => (i >= 128 && i < 228 ? (i - 127) / 100 : 0) }, n: 400 });
  approx(r.E[0][50], 0.3, 1e-12, 'W passes while idle');
  approx(r.E[0][128], 0.3 + 0.7 * 0.01, 1e-9, 'starts from the previous sample\'s W');
  approx(r.E[0][177], 0.3 + 0.7 * 0.5, 1e-9, 'halfway');
  approx(r.E[0][227], 1, 1e-9, 'reaches the target');
  assert(r.E[0][228] === 0, 'W (now 0) passes after the stage');
});

test('envelopes/linear: decays to a lower target, restarts on a new trigger', () => {
  const r = runCube('envelopes/linear', { knobs: [0.2], inputs: { W0: i => (i < 100 ? 1 : i >= 300 && i < 301 ? 0.6 : 0), N0: i => (i >= 100 && i < 200 ? (i - 99) / 100 : i >= 301 && i < 401 ? (i - 300) / 100 : 0) }, n: 500 });
  approx(r.E[0][199], 0.2, 1e-9, 'decayed to target');
  approx(r.E[0][301], 0.6 + (0.2 - 0.6) * 0.01, 1e-9, 'second trigger starts from the previous W');
  approx(r.E[0][401], 0, 1e-12, 'back to W');
  assert(r.E[0].every(Number.isFinite), 'finite');
});

test('envelopes/exp: geometric glide between start and target', () => {
  const run = (start, target) => runCube('envelopes/exp', { knobs: [target], inputs: { W0: i => (i < 128 ? start : 0), N0: i => (i >= 128 && i < 228 ? (i - 127) / 100 : 0) }, n: 300 });
  const a = run(0.5, 0.125);
  approx(a.E[0][50], 0.5, 1e-12, 'W passes while idle');
  approx(a.E[0][177], 0.25, 1e-9, 'halfway is the geometric mean');
  approx(a.E[0][227], 0.125, 1e-9, 'reaches the target');
  const z = run(0, 1);
  approx(z.E[0][177], 0.0001 * Math.pow(1e4, 0.5), 1e-9, 'zero start becomes 0.0001');
  const d = run(0.5, 0);
  approx(d.E[0][227], 0.0001, 1e-12, 'zero target becomes 0.0001');
  const m = run(-0.5, -0.125);
  approx(m.E[0][177], -0.25, 1e-9, 'negative levels work');
  const s = run(0.5, -0.5);
  approx(s.E[0][177], 0, 1e-9, 'opposite signs fall back to linear');
  assert(a.E[0][228] === 0, 'W passes after the stage');
});
