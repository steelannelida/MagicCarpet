// Tests for the 'filters' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const SR = 48000;
const sine = f => i => Math.sin(2 * Math.PI * f * i / SR);
// RMS of the second half of E0 for a sine input (input RMS is 0.7071)
const gainAt = (type, f, o = {}) => {
  const n = o.n || 4096, r = runCube(type, { n, inputs: { W0: sine(f), ...(o.inputs || {}) }, knobs: o.knobs, params: o.params });
  let s = 0; const e = r.E[0]; for (let i = n >> 1; i < n; i++) s += e[i] * e[i];
  finiteAll(e);
  return Math.sqrt(s / (n >> 1)) / Math.SQRT1_2;
};

test('filters/onepole: lowpass attenuates above the cutoff, -3 dB at cutoff', () => {
  approx(gainAt('filters/onepole', 100), 1, 0.01, 'passband');
  approx(gainAt('filters/onepole', 1000), Math.SQRT1_2, 0.03, 'cutoff');
  assert(gainAt('filters/onepole', 10000) < 0.15, 'stopband');
  const dc = runCube('filters/onepole', { inputs: { W0: constant(1) }, n: 4096 });
  approx(dc.E[0][4095], 1, 1e-6, 'DC gain');
});

test('filters/onepole: highpass blocks DC and passes highs', () => {
  const p = { mode: 'highpass' };
  approx(gainAt('filters/onepole', 10000, { params: p }), 1, 0.05, 'passband');
  assert(gainAt('filters/onepole', 100, { params: p }) < 0.15, 'stopband');
  approx(runCube('filters/onepole', { params: p, inputs: { W0: constant(1) }, n: 4096 }).E[0][4095], 0, 1e-6, 'DC');
});

test('filters/onepole: N adds octaves, extreme knobs stay finite', () => {
  const a = gainAt('filters/onepole', 4000, { knobs: [1000] }), b = gainAt('filters/onepole', 4000, { knobs: [1000], inputs: { N0: constant(2) } });
  assert(b > a * 2, 'two octaves up passes more');
  for (const k of [10, 20000]) for (const N of [-20, 20]) finiteAll(runCube('filters/onepole', { knobs: [k], inputs: { W0: sine(5000), N0: constant(N) }, n: 1024 }).E[0]);
});

test('filters/svf: lowpass attenuates, resonance peaks near cutoff', () => {
  approx(gainAt('filters/svf', 100), 1, 0.02, 'passband');
  approx(gainAt('filters/svf', 1000), Math.SQRT1_2, 0.03, 'Q 0.707 at cutoff');
  approx(gainAt('filters/svf', 10000), 0.01, 0.01, 'two decades... ~-40 dB at 10x');
  approx(gainAt('filters/svf', 1000, { knobs: [1000, 10] }), 10, 0.5, 'Q 10 at cutoff');
  assert(runCube('filters/svf', { inputs: { W0: constant(1) }, n: 4096 }).E[0][4095] > 0.999, 'DC gain 1');
});

test('filters/svf: highpass, bandpass, notch, allpass', () => {
  const m = mode => ({ params: { mode } });
  approx(gainAt('filters/svf', 10000, m('highpass')), 1, 0.02, 'hp pass');
  assert(gainAt('filters/svf', 100, m('highpass')) < 0.02, 'hp stop');
  approx(gainAt('filters/svf', 1000, m('bandpass'), 1), 1, 0.03, 'bp unity at cutoff');
  approx(gainAt('filters/svf', 1000, { params: { mode: 'bandpass' }, knobs: [1000, 10] }), 1, 0.03, 'bp unity at high Q');
  assert(gainAt('filters/svf', 1000, m('bandpass')) > 0.6 && gainAt('filters/svf', 50, m('bandpass')) < 0.15 && gainAt('filters/svf', 20000, m('bandpass')) < 0.15, 'bp');
  assert(gainAt('filters/svf', 1000, m('notch')) < 0.02, 'notch at cutoff');
  approx(gainAt('filters/svf', 100, m('notch')), 1, 0.03, 'notch passes lows');
  for (const f of [100, 1000, 8000]) approx(gainAt('filters/svf', f, m('allpass')), 1, 0.02, 'allpass ' + f);
});

test('filters/svf: shelves and peak apply the gain in dB', () => {
  const db = g => 20 * Math.log10(g);
  const m = (mode, gain) => ({ params: { mode, gain } });
  approx(db(gainAt('filters/svf', 50, m('lowshelf', 12))), 12, 0.3, 'low shelf boost');
  approx(db(gainAt('filters/svf', 15000, m('lowshelf', 12))), 0, 0.3, 'low shelf highs flat');
  approx(db(gainAt('filters/svf', 15000, m('highshelf', -12))), -12, 0.5, 'high shelf cut');
  approx(db(gainAt('filters/svf', 50, m('highshelf', -12))), 0, 0.3, 'high shelf lows flat');
  approx(db(gainAt('filters/svf', 1000, m('peak', 9))), 9, 0.3, 'peak at cutoff');
  approx(db(gainAt('filters/svf', 60, m('peak', 9))), 0, 0.5, 'peak away');
});

test('filters/svf: 4 and 8 poles are steeper', () => {
  const g2 = gainAt('filters/svf', 4000), g4 = gainAt('filters/svf', 4000, { params: { poles: 4 } }), g8 = gainAt('filters/svf', 4000, { params: { poles: 8 } });
  assert(g4 < g2 * 0.5 && g8 < g4 * 0.2, `slopes ${g2} ${g4} ${g8}`);
  approx(gainAt('filters/svf', 100, { params: { poles: 8 } }), 1, 0.02, 'passband');
});

test('filters/svf: stable with high Q and extreme / modulated knobs', () => {
  const noise = i => Math.sin(i * 12.9898) * 43758.5453 % 1;
  for (const mode of ['lowpass', 'highpass', 'bandpass', 'notch', 'allpass', 'lowshelf', 'highshelf', 'peak']) {
    for (const poles of [2, 8]) for (const kn of [[10, 0.5], [20000, 20], [1000, 20]]) {
      const e = runCube('filters/svf', { params: { mode, poles, gain: 6 }, knobs: kn, inputs: { W0: noise, N0: i => 6 * Math.sin(i * 0.01), N1: i => 50 * Math.sin(i * 0.02) }, n: 2048 }).E[0];
      finiteAll(e, mode);
      for (const v of e) assert(Math.abs(v) < 1e6, 'bounded ' + mode + ' ' + v);
    }
  }
  const e = runCube('filters/svf', { knobs: [1000, 20], inputs: { W0: i => (i === 0 ? 1 : 0) }, n: 20000 }).E[0];
  assert(Math.abs(e[19999]) < 1e-3, 'high-Q ring decays');
});

test('filters/differentiator: slope of a ramp, scaled', () => {
  const r = runCube('filters/differentiator', { knobs: [1], inputs: { W0: i => i * 0.001 }, n: 512 });
  approx(r.E[0][0], 0, 0, 'no first spike');
  for (let i = 1; i < 512; i++) approx(r.E[0][i], 0.001 * SR, 1e-6, 'slope');
  approx(runCube('filters/differentiator', { inputs: { W0: i => i * 0.001 }, n: 256 }).E[0][200], 0.001 * SR * 0.001, 1e-6, 'default scale');
  approx(runCube('filters/differentiator', { inputs: { W0: constant(3) }, n: 256 }).E[0][200], 0, 0, 'constant');
});

test('filters/integrator: accumulates W·gain/sr, trigger resets, clamps', () => {
  const r = runCube('filters/integrator', { knobs: [2], inputs: { W0: constant(1), N0: i => (i === 1000 ? 1 : 0) }, n: 2048 });
  approx(r.E[0][99], 100 * 2 / SR, 1e-12, 'ramp');
  approx(r.E[0][1000], 1 * 2 / SR, 1e-12, 'reset by trigger');
  approx(r.E[0][1001], 2 * 2 / SR, 1e-12, 'continues');
  const big = runCube('filters/integrator', { knobs: [1000], inputs: { W0: constant(1e9) }, n: 256 });
  approx(big.E[0][255], 1e6, 0, 'clamped');
  finiteAll(runCube('filters/integrator', { inputs: { W0: constant(-1e300) }, n: 256 }).E[0]);
});

test('filters/dcblock: removes DC, passes audio', () => {
  const dc = runCube('filters/dcblock', { inputs: { W0: constant(0.8) }, n: 48000 }).E[0];
  assert(Math.abs(dc[47999]) < 0.01, 'DC decays: ' + dc[47999]);
  approx(gainAt('filters/dcblock', 1000), 1, 0.01, 'passes 1 kHz');
  assert(gainAt('filters/dcblock', 1, { n: 48000 }) < 0.2, 'blocks 1 Hz');
  for (const k of [1, 200]) finiteAll(runCube('filters/dcblock', { knobs: [k], inputs: { W0: sine(100) }, n: 512 }).E[0]);
});

test('filters/eq: peak gain at freq, flat far away, transparent at 0 dB', () => {
  const db = g => 20 * Math.log10(g), k = g => ({ knobs: [1000, g, 0.707], n: 8192 });
  for (const g of [6, -6]) {
    approx(db(gainAt('filters/eq', 1000, k(g))), g, 0.2, 'peak ' + g);
    approx(db(gainAt('filters/eq', 40, k(g))), 0, 0.3, 'low far ' + g);
    approx(db(gainAt('filters/eq', 18000, k(g))), 0, 0.4, 'high far ' + g);
  }
  const x = i => Math.sin(i * 0.37) + 0.5 * Math.sin(i * 1.3), r = runCube('filters/eq', { inputs: { W0: x }, n: 1024 }).E[0];
  for (let i = 0; i < 1024; i++) approx(r[i], x(i), 1e-9, 'transparent');
});

test('filters/eq: shelves reach their gain at the extremes', () => {
  const db = g => 20 * Math.log10(g), p = (shape, g) => ({ params: { shape }, knobs: [1000, g, 0.707], n: 8192 });
  approx(db(gainAt('filters/eq', 30, p('lowshelf', 9))), 9, 0.3, 'low shelf lows');
  approx(db(gainAt('filters/eq', 18000, p('lowshelf', 9))), 0, 0.3, 'low shelf highs');
  approx(db(gainAt('filters/eq', 18000, p('highshelf', -9))), -9, 0.5, 'high shelf highs');
  approx(db(gainAt('filters/eq', 30, p('highshelf', -9))), 0, 0.3, 'high shelf lows');
});

test('filters/eq: N modulation (freq, gain, Q) is stable and shifts the band', () => {
  const noise = i => Math.sin(i * 12.9898) * 43758.5453 % 1;
  for (const shape of ['peak', 'lowshelf', 'highshelf']) for (const kn of [[10, 24, 0.1], [20000, -24, 20], [1000, 24, 20]]) {
    const e = runCube('filters/eq', { params: { shape }, knobs: kn, inputs: { W0: noise, N0: i => 6 * Math.sin(i * 0.01), N1: i => 40 * Math.sin(i * 0.05), N2: i => 50 * Math.sin(i * 0.02) }, n: 4096 }).E[0];
    finiteAll(e, shape);
    for (const v of e) assert(Math.abs(v) < 1e6, 'bounded ' + shape);
  }
  const a = gainAt('filters/eq', 2000, { knobs: [1000, 12, 0.707], n: 8192 }), b = gainAt('filters/eq', 2000, { knobs: [1000, 12, 0.707], inputs: { N0: constant(1) }, n: 8192 });
  approx(20 * Math.log10(b), 12, 0.3, 'N0 octave up moves peak');
  assert(b > a, 'shifted');
  approx(20 * Math.log10(gainAt('filters/eq', 1000, { knobs: [1000, 0, 0.707], inputs: { N1: constant(6) }, n: 8192 })), 6, 0.3, 'N1 adds dB');
});
