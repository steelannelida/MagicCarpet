// Tests for the 'routing' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';
import { REGISTRY } from "../../scripts/cubes/index.js";

const route = (params, extra = {}) => runCube('routing/through', { params, inputs: { W0: constant(1), N0: constant(2) }, n: 256, ...extra });
const P = (we, ws, ne, ns) => ({ we, ws, ne, ns });

test('routing/through: each route, summed when two feed one output', () => {
  const cases = [[P(1, 0, 0, 0), 1, 0], [P(0, 0, 0, 1), 0, 2], [P(0, 1, 0, 0), 0, 1], [P(0, 0, 1, 0), 2, 0], [P(1, 0, 0, 1), 1, 2],
    [P(0, 1, 1, 0), 2, 1], [P(1, 1, 0, 0), 1, 1], [P(0, 0, 1, 1), 2, 2], [P(1, 0, 1, 0), 3, 0], [P(0, 1, 0, 1), 0, 3]];
  for (const [p, e, s] of cases) {
    const r = route(p);
    approx(r.E[0][100], e, 1e-12, 'E ' + JSON.stringify(p)); approx(r.S[0][100], s, 1e-12, 'S ' + JSON.stringify(p));
  }
});

test('routing/through: off acts like an empty cell; variants are well formed', () => {
  const r = route(P(0, 1, 1, 0), { on: false });
  assert(r.E[0].every(v => v === 1) && r.S[0].every(v => v === 2), 'off: W to E, N to S');
  const def = REGISTRY['routing/through'];
  assert(def.variants.length === 8, '8 variants (straight runs need no wire)');
  for (const v of def.variants) assert(['we', 'ws', 'ne', 'ns'].every(k => typeof v.params[k] === 'boolean'), v.name + ' params');
  assert(typeof def.symbol === 'function' && def.symbol({ params: P(0, 1, 1, 0) }).includes('<svg'), 'symbol draws the routes');
});

const ins3 = { W0: constant(1), W1: constant(2), W2: constant(3) };

test('routing/mux: N selects an input by threshold count', () => {
  const run = x => runCube('routing/mux', { h: 3, inputs: { ...ins3, N0: constant(x) }, n: 256 });
  approx(run(0.2).E[0][50], 1, 1e-12, 'below all thresholds');
  approx(run(1 / 3).E[0][50], 2, 1e-12, 'a threshold counts when N >= t');
  approx(run(0.5).E[0][50], 2, 1e-12, 'middle');
  approx(run(0.9).E[0][50], 3, 1e-12, 'top');
  approx(run(-5).E[0][50], 1, 1e-12, 'clamped low');
  const r = run(0.9);
  assert(r.E[1].every(v => v === 0) && r.E[2].every(v => v === 0), 'other E are 0');
  const k = runCube('routing/mux', { h: 3, knobs: [0.1, 0.2], inputs: { ...ins3, N0: constant(0.15) }, n: 64 });
  approx(k.E[0][10], 2, 1e-12, 'knob thresholds');
  approx(runCube('routing/mux', { h: 3, on: false, inputs: ins3 }).E[1][10], ins3.W1(10), 1e-12, 'off: each W passes to its E');
});

test('routing/demux: W goes to the selected E, others are 0', () => {
  const run = x => runCube('routing/demux', { h: 3, inputs: { W0: constant(1), N0: constant(x) }, n: 256 });
  for (const [x, k] of [[0.1, 0], [0.5, 1], [0.9, 2]]) {
    const r = run(x);
    for (let e = 0; e < 3; e++) approx(r.E[e][50], e === k ? 1 : 0, 1e-12, `x=${x} E${e}`);
  }
  approx(runCube('routing/demux', { h: 2, on: false, inputs: { W0: constant(1) } }).E[0][10], 1, 1e-12, 'off: W passes to E');
});

test('routing/xfade: interpolates between neighbouring inputs, clamps outside', () => {
  const run = x => runCube('routing/xfade', { h: 3, inputs: { W0: constant(1), W1: constant(2), W2: constant(4), N0: constant(x) }, n: 128 });
  approx(run(0.25).E[0][50], 1.5, 1e-9, 'between 0 and 1');
  approx(run(0.75).E[0][50], 3, 1e-9, 'between 1 and 2');
  approx(run(0.5).E[0][50], 2, 1e-9, 'on a position');
  approx(run(-1).E[0][50], 1, 1e-12, 'clamps low');
  approx(run(2).E[0][50], 4, 1e-12, 'clamps high');
  assert(run(0.25).E[1].every(v => v === 0) && run(0.25).E[2].every(v => v === 0), 'other E are 0');
  const k = runCube('routing/xfade', { h: 2, knobs: [0.2, 0.2], inputs: { W0: constant(1), W1: constant(3), N0: constant(0.2) }, n: 64 });
  assert(Number.isFinite(k.E[0][10]), 'equal positions stay finite');
});

test('routing/broadcast: every E copies W', () => {
  const r = runCube('routing/broadcast', { h: 3, inputs: { W0: i => i / 100 }, n: 256 });
  for (const e of r.E) eqArr(e, r.E[0]);
  approx(r.E[2][50], 0.5, 1e-12, 'copy');
  assert(runCube('routing/broadcast', { inputs: { W0: constant(1) } }).E.length === 2, 'default h = 2');
});

test('routing/mixer: E passes W, S adds the gained W to N', () => {
  const ins = { W0: constant(0.5), N0: constant(0.25) };
  const r = runCube('routing/mixer', { inputs: ins, n: 256 });
  approx(r.E[0][10], 0.5, 1e-12, 'E = W');
  approx(r.S[0][10], 0.75, 1e-12, '0 dB');
  approx(runCube('routing/mixer', { knobs: [-6.020599913], inputs: ins }).S[0][200], 0.25 + 0.25, 1e-6, '-6 dB');
  approx(runCube('routing/mixer', { knobs: [-60], inputs: ins }).S[0][200], 0.25, 1e-12, '-60 dB is silent');
  approx(runCube('routing/mixer', { knobs: [12], inputs: ins }).S[0][200], 0.25 + 0.5 * Math.pow(10, 0.6), 1e-9, '+12 dB');
  const off = runCube('routing/mixer', { on: false, inputs: ins });
  approx(off.S[0][10], 0.25, 1e-12, 'off: N passes to S');
});

test('routing/mixerk: each row has its gain, S sums N and all rows', () => {
  const r = runCube('routing/mixerk', { h: 3, knobs: [0, -60, 6.020599913], inputs: { W0: constant(1), W1: constant(10), W2: constant(0.25), N0: constant(0.5) }, n: 256 });
  approx(r.S[0][100], 0.5 + 1 + 0 + 0.5, 1e-6, 'sum');
  approx(r.E[1][100], 10, 1e-12, 'E_i = W_i');
  assert(runCube('routing/mixerk', {}).E.length === 4, 'default h = 4');
  assert(runCube('routing/mixerk', { h: 2, on: false, inputs: { N0: constant(0.3), W0: constant(1) } }).S[0][5] === 0.3, 'off: N passes');
});

test('routing/stereo: volume and equal-power pan sum to E0 (left) and E1 (right)', () => {
  const ins = { W0: constant(1), W1: constant(1), W2: constant(1) };
  // h=2: knobs = [vol0, vol1, pan0, pan1]
  const r = runCube('routing/stereo', { h: 2, knobs: [0, 0, -1, 1], inputs: ins, n: 256 });
  approx(r.E[0][100], 1, 1e-12, 'hard left / hard right: left sum');
  approx(r.E[1][100], 1, 1e-12, 'right sum');
  const c = runCube('routing/stereo', { h: 2, knobs: [0, -60, 0, 0], inputs: ins, n: 256 });
  approx(c.E[0][100], Math.SQRT1_2, 1e-12, 'centre is -3 dB');
  approx(c.E[1][100], Math.SQRT1_2, 1e-12, 'centre is -3 dB, right');
  const h3 = runCube('routing/stereo', { h: 3, inputs: ins, n: 128 });
  assert(h3.E[2].every(v => v === 0), 'E2 is 0');
  approx(runCube('routing/stereo', { h: 2, on: false, inputs: ins }).E[1][10], ins.W1(10), 1e-12, 'off: each W passes to its E');
  assert(runCube('routing/stereo', {}).c.h === 4, 'default h = 4');
});

test('routing/ab: E = mix*N + (1-mix)*W', () => {
  const ins = { W0: constant(1), N0: constant(3) };
  approx(runCube('routing/ab', { inputs: ins }).E[0][100], 2, 1e-12, 'default 0.5');
  approx(runCube('routing/ab', { knobs: [0], inputs: ins }).E[0][100], 1, 1e-12, 'mix 0 = W');
  approx(runCube('routing/ab', { knobs: [1], inputs: ins }).E[0][100], 3, 1e-12, 'mix 1 = N');
  approx(runCube('routing/ab', { knobs: [0.25], inputs: ins }).E[0][100], 1.5, 1e-12, 'mix 0.25');
  const r = runCube('routing/ab', { inputs: ins });
  approx(r.S[0][10], 3, 1e-12, 'N passes to S');
  approx(runCube('routing/ab', { on: false, inputs: ins }).E[0][10], 1, 1e-12, 'off passes W');
});

test('routing/gain: knob plus N in dB, minimum mutes', () => {
  const r = runCube('routing/gain', { knobs: [-6], inputs: { W0: constant(1), N0: constant(-6) } });
  approx(r.E[0][600], Math.pow(10, -12 / 20), 1e-9, '-12 dB total');
  const m = runCube('routing/gain', { knobs: [-60], inputs: { W0: constant(1), N0: constant(40) } });
  approx(m.E[0][600], 0, 0, 'muted at minimum');
});

test('routing/vca: E = W × N × gain', () => {
  const r = runCube('routing/vca', { inputs: { W0: constant(0.5), N0: constant(0.4) }, n: 256 });
  approx(r.E[0][100], 0.2, 1e-12, '0 dB');
  const g = runCube('routing/vca', { knobs: [6.0206], inputs: { W0: constant(0.5), N0: constant(0.4) }, n: 256 });
  approx(g.E[0][200], 0.4, 1e-4, '+6 dB doubles');
  const z = runCube('routing/vca', { inputs: { W0: constant(0.5) }, n: 256 });
  approx(z.E[0][100], 0, 1e-12, 'no N: silent');
});
