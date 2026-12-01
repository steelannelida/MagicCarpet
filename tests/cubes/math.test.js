// Tests for the 'math' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('math/plus: E = W + N + knob, N off by default', () => {
  const r = runCube('math/plus', { knobs: [0.5], inputs: { W0: constant(1), N0: constant(10) } });
  approx(r.E[0][600], 1.5, 1e-9, 'N disabled by default');
  const r2 = runCube('math/plus', { knobs: [0.5], inputs: { W0: constant(1), N0: constant(10) }, settings: { N0: { gain: 0.5, enabled: true } } });
  approx(r2.E[0][600], 6.5, 1e-9, 'N enabled with gain');
});

const at = (r, i = 0, k = 600) => r.E[i][k];

test('math/constant: E = value regardless of input', () => {
  approx(at(runCube('math/constant', { knobs: [3.5], inputs: { W0: constant(9) } })), 3.5, 1e-9);
  approx(at(runCube('math/constant', {})), 0, 1e-9, 'default 0');
});

// One-sample helper: E0 of a 1x1 binary cube for W, N (enabled when given) and knob.
const bin = (type, w, k, nv, params) => at(runCube(type, { knobs: [k], params, inputs: { W0: constant(w), N0: constant(nv || 0) }, settings: nv === undefined ? {} : { N0: { gain: 1, enabled: true } } }));

test('math/minus: E = W − (N + knob)', () => {
  approx(bin('math/minus', 5, 0), 5, 1e-9, 'neutral');
  approx(bin('math/minus', 5, 2), 3, 1e-9);
  approx(bin('math/minus', 5, 2, 1), 2, 1e-9, 'N + knob');
});

test('math/multiply: E = W × (N + knob)', () => {
  approx(bin('math/multiply', 5, 1), 5, 1e-9, 'neutral');
  approx(bin('math/multiply', 5, 0.5), 2.5, 1e-9);
  approx(bin('math/multiply', 5, 1, 2), 15, 1e-9, 'N + knob');
});

test('math/divide: E = W / (N + knob), /0 = 0', () => {
  approx(bin('math/divide', 6, 1), 6, 1e-9, 'neutral');
  approx(bin('math/divide', 6, 4), 1.5, 1e-9);
  approx(bin('math/divide', 6, 0), 0, 1e-9, 'divide by zero');
  approx(bin('math/divide', 6, -2, 2), 0, 1e-9, 'N + knob = 0');
});

test('math/mod: floored remainder', () => {
  approx(bin('math/mod', 2.75, 1), 0.75, 1e-9, 'fractional part');
  approx(bin('math/mod', -0.25, 1), 0.75, 1e-9, 'floored');
  approx(bin('math/mod', 7, 3), 1, 1e-9);
  approx(bin('math/mod', 7, 0), 0, 1e-9, 'm = 0');
});

test('math/power: E = W ^ (N + knob)', () => {
  approx(bin('math/power', 3, 1), 3, 1e-9, 'neutral');
  approx(bin('math/power', 3, 2), 9, 1e-9);
  approx(bin('math/power', 4, 0.5), 2, 1e-9);
  approx(bin('math/power', -4, 0.5), 0, 1e-9, 'invalid');
  approx(bin('math/power', 0, -1), 0, 1e-9, 'infinite');
});

test('math/exp: E = base ^ W', () => {
  approx(bin('math/exp', 1, Math.E), Math.E, 1e-9, 'e^1');
  approx(bin('math/exp', 3, 2), 8, 1e-9);
  approx(bin('math/exp', 0.5, 0, 4), 2, 1e-9, 'N + knob = 4');
  approx(bin('math/exp', 0.5, -4), 0, 1e-9, 'invalid');
});

test('math/log: log base', () => {
  approx(bin('math/log', Math.E, Math.E), 1, 1e-9, 'ln e');
  approx(bin('math/log', 8, 2), 3, 1e-9);
  approx(bin('math/log', 0, 2), 0, 1e-9, 'W = 0');
  approx(bin('math/log', -1, 2), 0, 1e-9, 'W < 0');
  approx(bin('math/log', 8, 1), 0, 1e-9, 'base 1');
  approx(bin('math/log', 8, -2), 0, 1e-9, 'base < 0');
});

test('math/min: E = min(W, N + knob)', () => {
  approx(bin('math/min', -5, Infinity), -5, 1e-9, 'neutral');
  approx(bin('math/min', 5, 2), 2, 1e-9);
  approx(bin('math/min', 1, 2), 1, 1e-9);
  approx(bin('math/min', 5, 1, 3), 4, 1e-9, 'N + knob');
});

test('math/max: E = max(W, N + knob)', () => {
  approx(bin('math/max', -5, -Infinity), -5, 1e-9, 'neutral');
  approx(bin('math/max', 5, 7), 7, 1e-9);
  approx(bin('math/max', 5, 2), 5, 1e-9);
  approx(bin('math/max', 5, 1, 3), 5, 1e-9, 'N + knob');
});

test('math/compare: each op, N + knob', () => {
  const t = (op, w, k, r) => approx(bin('math/compare', w, k, undefined, { op }), r, 1e-9, op + ' ' + w + ' ' + k);
  t('>', 1, 0, 1); t('>', 0, 0, 0); t('≥', 0, 0, 1); t('≥', -1, 0, 0);
  t('<', -1, 0, 1); t('<', 0, 0, 0); t('≤', 0, 0, 1); t('≤', 1, 0, 0);
  t('=', 2, 2, 1); t('=', 2, 3, 0); t('≠', 2, 3, 1); t('≠', 2, 2, 0);
  approx(bin('math/compare', 1, 0, 1, { op: '>' }), 0, 1e-9, 'N + knob = 1, 1 > 1 false');
  approx(bin('math/compare', 1, 0), 1, 1e-9, 'default op >');
});

test('math/and: truth table', () => {
  const t = (w, k, r) => approx(bin('math/and', w, k), r, 1e-9, w + ' and ' + k);
  t(1, 1, 1); t(1, 0, 0); t(0, 1, 0); t(0, 0, 0); t(-1, 1, 0); t(0.2, 0.2, 1);
  approx(bin('math/and', 1, 0, 1), 1, 1e-9, 'N + knob');
});

test('math/or: truth table', () => {
  const t = (w, k, r) => approx(bin('math/or', w, k), r, 1e-9, w + ' or ' + k);
  t(1, 1, 1); t(1, 0, 1); t(0, 1, 1); t(0, 0, 0); t(-1, -1, 0);
  approx(bin('math/or', 0, 0, 1), 1, 1e-9, 'N + knob');
});

test('math/xor: truth table', () => {
  const t = (w, k, r) => approx(bin('math/xor', w, k), r, 1e-9, w + ' xor ' + k);
  t(1, 1, 0); t(1, 0, 1); t(0, 1, 1); t(0, 0, 0);
  approx(bin('math/xor', 1, 0, 1), 0, 1e-9, 'N + knob');
});

test('math/binary: every op, E1 silent', () => {
  const r = (op, a, b) => { const x = runCube('math/binary', { params: { op }, inputs: { W0: constant(a), W1: constant(b) } }); assert(x.E[1][600] === 0, 'E1 silent'); return at(x); };
  const cases = [['+', 5, 2, 7], ['−', 5, 2, 3], ['×', 5, 2, 10], ['÷', 5, 2, 2.5], ['÷', 5, 0, 0], ['mod', 5.5, 2, 1.5], ['mod', 5, 0, 0], ['pow', 2, 3, 8], ['pow', -8, 0.5, 0],
    ['min', 5, 2, 2], ['max', 5, 2, 5], ['>', 5, 2, 1], ['>', 2, 5, 0], ['<', 2, 5, 1], ['=', 2, 2, 1], ['=', 2, 3, 0], ['and', 1, 1, 1], ['and', 1, 0, 0], ['or', 0, 1, 1], ['or', 0, 0, 0], ['xor', 1, 1, 0], ['xor', 1, 0, 1]];
  for (const [op, a, b, e] of cases) approx(r(op, a, b), e, 1e-9, a + ' ' + op + ' ' + b);
  approx(r(undefined, 1, 2), 3, 1e-9, 'default +');
});

test('math/reduce: connected inputs only', () => {
  const r = (op, vals, h = 4) => { const inputs = {}; vals.forEach((v, i) => { if (v !== null) inputs['W' + i] = constant(v); }); const x = runCube('math/reduce', { h, params: { op }, inputs }); for (let i = 1; i < h; i++) assert(x.E[i][600] === 0, 'E' + i + ' silent'); return at(x); };
  approx(r('sum', [1, 2, null, 4]), 7, 1e-9, 'sum skips unconnected');
  approx(r('product', [2, 3, null, 4]), 24, 1e-9);
  approx(r('min', [3, null, -2, 5]), -2, 1e-9, 'min ignores unconnected zeros');
  approx(r('max', [-3, null, -2, -5]), -2, 1e-9, 'max ignores unconnected zeros');
  approx(r('and', [1, 2, null, 0.5]), 1, 1e-9); approx(r('and', [1, 0, 1, 1]), 0, 1e-9);
  approx(r('or', [0, null, 0, 0]), 0, 1e-9); approx(r('or', [0, null, 3, 0]), 1, 1e-9);
  approx(r('sum', [null, null, null, null]), 0, 1e-9, 'none connected');
  approx(r('sum', [1, 2, 3, 4, 5, 6], 6), 21, 1e-9, 'resized');
  approx(r(undefined, [1, 2]), 3, 1e-9, 'default sum');
});

test('math/function: every function, invalid = 0', () => {
  const f = (fn, x) => at(runCube('math/function', { params: { fn }, inputs: { W0: constant(x) } }));
  const cases = [['sin', Math.PI / 2, 1], ['cos', 0, 1], ['tan', Math.PI / 4, 1], ['asin', 1, Math.PI / 2], ['acos', 1, 0], ['atan', 1, Math.PI / 4],
    ['sinh', 1, Math.sinh(1)], ['cosh', 1, Math.cosh(1)], ['tanh', 1, Math.tanh(1)], ['asinh', 1, Math.asinh(1)], ['acosh', 2, Math.acosh(2)], ['atanh', 0.5, Math.atanh(0.5)],
    ['exp', 1, Math.E], ['ln', Math.E, 1], ['log2', 8, 3], ['log10', 1000, 3], ['sqrt', 9, 3], ['abs', -2.5, 2.5], ['sign', -3, -1], ['sign', 0, 0],
    ['floor', -1.5, -2], ['ceil', -1.5, -1], ['trunc', -1.5, -1], ['frac', 2.75, 0.75], ['frac', -0.25, 0.75], ['neg', 2, -2], ['not', 0, 1], ['not', -1, 1], ['not', 0.5, 0]];
  for (const [fn, x, e] of cases) approx(f(fn, x), e, 1e-9, fn + '(' + x + ')');
  for (const [fn, x] of [['sqrt', -1], ['asin', 2], ['acos', 2], ['acosh', 0.5], ['atanh', 1], ['atanh', 2], ['ln', 0], ['ln', -1], ['log2', 0], ['log10', -5]]) approx(f(fn, x), 0, 1e-9, 'invalid ' + fn + '(' + x + ')');
  approx(f(undefined, Math.PI / 2), 1, 1e-9, 'default sin');
});

test('math/breakpoints: identity, sorting, ends hold', () => {
  const f = (x, k, w = 3) => at(runCube('math/breakpoints', { w, h: 2, knobs: k, inputs: { W0: constant(x) } }));
  approx(f(0.3, [0, 0.5, 1, 0, 0.5, 1]), 0.3, 1e-9, 'identity');
  approx(f(0.25, [0, 0.5, 1, 0, 1, 0]), 0.5, 1e-9, 'segment 1');
  approx(f(0.75, [0, 0.5, 1, 0, 1, 0]), 0.5, 1e-9, 'segment 2');
  approx(f(-3, [0, 0.5, 1, 2, 1, 0]), 2, 1e-9, 'below first');
  approx(f(9, [0, 0.5, 1, 2, 1, 0]), 0, 1e-9, 'above last');
  approx(f(0.25, [1, 0, 0.5, 0, 10, 4]), 7, 1e-9, 'x sorted: points (0,10) (0.5,4) (1,0)');
  approx(f(0.5, [0, 1, 0.2, 0.8], 2), 0.5, 1e-9, 'two points');
  approx(runCube('math/breakpoints', { inputs: { W0: constant(0.4) } }).E[1][600], 0, 1e-12, 'E1 silent');
  approx(at(runCube('math/breakpoints', { inputs: { W0: constant(0.4) } })), 0.4, 1e-9, 'default identity');
});

test('math/curve: segment shaping, identity default, silent extra outputs', () => {
  const f = (x, c) => at(runCube('math/curve', { w: 2, h: 3, knobs: [0, 1, 0, 1, c], inputs: { W0: constant(x) } }));
  approx(f(0.5, 0), 0.5, 1e-9, 'straight');
  approx(f(0.5, 0.5), 0.125, 1e-9, 'c > 0: t^3');
  approx(f(0.5, -0.5), 0.875, 1e-9, 'c < 0');
  approx(f(0.5, 1), Math.pow(0.5, 5), 1e-9, 'c = 1');
  approx(f(2, 0.5), 1, 1e-9, 'above last');
  const r = runCube('math/curve', { inputs: { W0: constant(0.3) } });
  approx(at(r), 0.3, 1e-9, 'default identity');
  assert(r.E[1][600] === 0 && r.E[2][600] === 0, 'E1, E2 silent');
});
