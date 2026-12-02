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

test('time/ratio: xK makes K faster ramps, 0 stays 0', () => {
  const r = runCube('time/ratio', { params: { num: 3, den: 1 }, inputs: { W0: i => (i < 100 ? 0 : ((i - 100) % 600 + 1) / 600) }, n: 800 });
  assert(r.E[0].slice(0, 100).every(v => v === 0), 'off');
  approx(r.E[0][100], 3 / 600, 1e-12, 'first');
  approx(r.E[0][299], 1, 1e-9, 'one third through the ramp: 1');
  approx(r.E[0][300], 3 / 600, 1e-9, 'restarts');
  approx(r.E[0][699], 1, 1e-9, 'ends at 1');
});

test('time/ratio: divK counts restarts, resets on 0', () => {
  const W0 = i => (i < 400 ? (i % 100 + 1) / 100 : 0);
  const r = runCube('time/ratio', { params: { num: 1, den: 4 }, inputs: { W0 }, n: 512 });
  approx(r.E[0][49], 0.5 / 4, 1e-12, 'bar start');
  approx(r.E[0][149], (1 + 0.5) / 4, 1e-12, 'second beat');
  approx(r.E[0][399], 1, 1e-12, 'end of the bar');
  assert(r.E[0][400] === 0, 'off');
  const q = runCube('time/ratio', { params: { num: 1, den: 2 }, inputs: { W0: i => (i % 100 + 1) / 100 }, n: 400 });
  approx(q.E[0][199], 1, 1e-12, 'M = 2 wraps');
  approx(q.E[0][200], 0.01 / 2, 1e-12, 'count back to 0');
});

test('time/ratio: 3:2 is phase-locked over several input cycles, never 0 while running', () => {
  const P = 100, W0 = i => (i < 1000 ? (i % P + 1) / P : 0);
  const r = runCube('time/ratio', { params: { num: 3, den: 2 }, inputs: { W0 }, n: 1100 });
  const E = r.E[0];
  for (let i = 0; i < 1000; i++) {
    assert(E[i] > 0 && E[i] <= 1, 'in (0,1] at ' + i);
    const pos = ((i % (2 * P)) + 1) / (2 * P) * 3;      // position within the 2-input-cycle bar, times 3
    const want = pos - Math.ceil(pos) + 1;
    approx(E[i], want, 1e-9, 'phase at ' + i);
  }
  let drops = 0;
  for (let i = 1; i < 200; i++) if (E[i] < E[i - 1]) drops++;
  assert(drops === 2, '3 ramps per 2 inputs (first restart at the bar start): ' + drops);
  assert(E.slice(1000).every(v => v === 0), 'reset on W = 0');
  const again = runCube('time/ratio', { params: { num: 3, den: 2 }, inputs: { W0: i => (i < 50 ? (i % P + 1) / P : i < 60 ? 0 : ((i - 60) % P + 1) / P) }, n: 200 });
  approx(again.E[0][60], 3 / (2 * P), 1e-12, 'count restarts at 0 after W = 0');
});

test('time/rt2ramp: wraps time by the period', () => {
  const r = runCube('time/rt2ramp', { knobs: [0.5], inputs: { W0: i => (i < 10 ? 0 : (i - 9) / 48000) }, n: 512 });
  assert(r.E[0][5] === 0, 'off');
  approx(r.E[0][19], 10 / 48000 / 0.5, 1e-9, 'ramp');
  const r2 = runCube('time/rt2ramp', { knobs: [0.001 * 20], inputs: { W0: i => (i + 1) / 48000 }, n: 1000 });
  assert(r2.E[0].every(v => v > 0 && v <= 1), 'in (0,1]');
});

test('time/ramp2rt: seconds since W turned on', () => {
  const r = runCube('time/ramp2rt', { inputs: { W0: i => (i >= 100 && i < 300 ? 0.5 : 0) }, n: 512 });
  assert(r.E[0][99] === 0, 'off');
  approx(r.E[0][100], 1 / 48000, 1e-12, 'first sample 1/sr');
  approx(r.E[0][299], 200 / 48000, 1e-12, 'counts');
  assert(r.E[0][300] === 0, 'off again');
});

test('time/note2rt: real speed at the root, double an octave up', () => {
  const at = (m, root) => {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    return runCube('time/note2rt', { knobs: [root], inputs: { W0: i => { const x = (i + 1) * f / 48000; return x - Math.ceil(x) + 1; } }, n: 4800 });
  };
  approx(at(60, 60).E[0][4799], 4800 / 48000, 1e-6, 'root: real time');
  approx(at(72, 60).E[0][4799], 2 * 4800 / 48000, 1e-4, 'octave up: twice as fast');
  const off = runCube('time/note2rt', { inputs: { W0: constant(0) }, n: 256 });
  assert(off.E[0].every(v => v === 0), 'off');
});

test('time/rt2note: wraps time at the root frequency', () => {
  const r = runCube('time/rt2note', { knobs: [69], inputs: { W0: i => (i < 5 ? 0 : (i - 4) / 48000) }, n: 512 });
  assert(r.E[0][3] === 0, 'off');
  approx(r.E[0][5], 440 / 48000, 1e-9, 'phase');
  assert(r.E[0].slice(5).every(v => v > 0 && v <= 1), 'in (0,1]');
});

test('time/unwrap: adds the restart count to the ramp', () => {
  const r = runCube('time/unwrap', { inputs: { W0: i => (i < 300 ? (i % 100 + 1) / 100 : 0) }, n: 400 });
  approx(r.E[0][49], 0.5, 1e-12, 'first run');
  approx(r.E[0][149], 1.5, 1e-12, 'second run');
  approx(r.E[0][299], 3, 1e-12, 'third ends');
  assert(r.E[0][300] === 0, 'off');
});
