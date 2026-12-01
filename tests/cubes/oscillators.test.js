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

test('oscillators/oscillator: frequency = knob + W0, phase in (0,1]', () => {
  const r = runCube('oscillators/oscillator', { knobs: [480], inputs: { W0: constant(480) }, n: 1024 });
  const e = r.E[0];
  for (let i = 0; i < e.length; i++) assert(e[i] > 0 && e[i] <= 1, 'range ' + e[i]);
  for (const d of incs(e)) approx(d, 960 / 48000, 1e-9, 'increment');
});

test('oscillators/oscillator: negative frequency runs backwards, still in (0,1]', () => {
  const r = runCube('oscillators/oscillator', { knobs: [10], inputs: { W0: constant(-490) }, n: 512 });
  const e = r.E[0];
  for (let i = 0; i < e.length; i++) assert(e[i] > 0 && e[i] <= 1, 'range');
  approx(e[0], 1 - 480 / 48000, 1e-9, 'first');
  approx(e[1] - e[0], -0.01, 1e-9, 'backwards');
});

test('oscillators/oscillator: N trigger resets; off gives 0 and resets', () => {
  const r = runCube('oscillators/oscillator', { knobs: [480], inputs: { N0: i => (i === 100 ? 1 : 0) }, n: 256 });
  approx(r.E[0][98], 0.99, 1e-9, 'running');
  approx(r.E[0][100], 0.01, 1e-12, 'reset to first increment');
  const o = runCube('oscillators/oscillator', { on: false, knobs: [480], n: 256 });
  approx(o.E[0][50], 0, 0, 'off');
});

test('oscillators/triangle: skew shapes the peak, 0 stays 0', () => {
  const W = i => [0, 0.25, 0.5, 0.75, 1][i % 5];
  const r = runCube('oscillators/triangle', { inputs: { W0: W }, n: 5 });
  eqArr(Array.from(r.E[0]), [0, 0, 1, 0, -1], 1e-9);
  const k = runCube('oscillators/triangle', { knobs: [0.25], inputs: { W0: W }, n: 5 });
  eqArr(Array.from(k.E[0]), [0, 1, 1 - 2 * 0.25 / 0.75, 1 - 2 * 0.5 / 0.75, -1], 1e-9);
});

test('oscillators/triangle: N adds to skew, clamped', () => {
  const r = runCube('oscillators/triangle', { knobs: [0.5], inputs: { W0: constant(0.5), N0: constant(5) }, n: 8 });
  approx(r.E[0][7], -1 + 2 * 0.5 / 0.999, 1e-9, 'clamped to 0.999');
});

test('oscillators/saw: 2x-1, 0 stays 0', () => {
  const r = runCube('oscillators/saw', { inputs: { W0: i => [0, 0.25, 0.5, 1][i % 4] }, n: 4 });
  eqArr(Array.from(r.E[0]), [0, -0.5, 0, 1], 1e-12);
});

test('oscillators/square: pulse width from knob and N, 0 stays 0', () => {
  const W = i => [0, 0.25, 0.5, 0.75][i % 4];
  eqArr(Array.from(runCube('oscillators/square', { inputs: { W0: W }, n: 4 }).E[0]), [0, 1, 1, -1], 0);
  eqArr(Array.from(runCube('oscillators/square', { knobs: [0.3], inputs: { W0: W }, n: 4 }).E[0]), [0, 1, -1, -1], 0);
  eqArr(Array.from(runCube('oscillators/square', { knobs: [0.3], inputs: { W0: W, N0: constant(0.3) }, n: 4 }).E[0]), [0, 1, 1, -1], 0);
  eqArr(Array.from(runCube('oscillators/square', { knobs: [0], inputs: { W0: W, N0: constant(-1) }, n: 4 }).E[0]), [0, -1, -1, -1], 0);
});
