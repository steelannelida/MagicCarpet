// Tests for the 'oscillators' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('oscillators/sine: sin(2πW), 0 stays 0', () => {
  const r = runCube('oscillators/sine', { inputs: { W0: i => (i < 100 ? 0 : 0.25) } });
  approx(r.E[0][50], 0, 0, 'off');
  approx(r.E[0][200], 1, 1e-12, 'quarter phase');
});

// phase increment per sample of a signal that is never 0 and wraps in (0,1]
const incs = (E, from = 1) => { const d = []; for (let i = from; i < E.length; i++) { let x = E[i] - E[i - 1]; if (x < 0) x += 1; d.push(x); } return d; };

test('oscillators/phasor: ratio scales the note frequency, 0 stays 0', () => {
  const inc = 0.01, W = i => (i < 50 ? 0 : (((i - 50) + 1) * inc) % 1 || 1);
  const r = runCube('oscillators/phasor', { knobs: [2], inputs: { W0: W }, n: 1024 });
  approx(r.E[0][10], 0, 0, 'off');
  approx(r.E[0][50], 0.02, 1e-9, 'restarts at first increment');
  for (const d of incs(r.E[0], 60)) approx(d, 0.02, 1e-9, 'increment');
  finiteAll(r.E[0]);
});

test('oscillators/phasor: N trigger hard-syncs', () => {
  const W = i => ((i + 1) * 0.01) % 1 || 1;
  const r = runCube('oscillators/phasor', { inputs: { W0: W, N0: i => (i < 100 ? 0 : i - 99 <= 10 ? (i - 99) / 10 : 0) }, n: 400 });
  approx(r.E[0][98], 0.99, 1e-9, 'before sync');
  approx(r.E[0][100], 0.01, 1e-9, 'restarted');
  approx(r.E[0][101], 0.02, 1e-9, 'running again');
});
