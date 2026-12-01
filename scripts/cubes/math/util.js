// DOM-free helpers shared by the math cubes.
import { same, off, knob, finite, svgText } from '../lib.js';

// Knob value at fraction t of the block; infinite knobs (min/max neutral) are not interpolated.
export const kv = (k0, k1, t) => (k0 === k1 || !isFinite(k0) || !isFinite(k1) ? k1 : k0 + (k1 - k0) * t);

const EPS = 1e-9;
export const fmod = (a, m) => (m === 0 ? 0 : a - m * Math.floor(a / m));
export const logb = (a, b) => (a <= 0 || b <= 0 || b === 1 ? 0 : Math.log(a) / Math.log(b));

// Binary operations a op b. Results may be non-finite; callers wrap them in finite().
export const OPS = {
  '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b,
  '÷': (a, b) => (b === 0 ? 0 : a / b), mod: fmod, pow: Math.pow,
  min: Math.min, max: Math.max,
  '>': (a, b) => +(a > b), '≥': (a, b) => +(a >= b), '<': (a, b) => +(a < b), '≤': (a, b) => +(a <= b),
  '=': (a, b) => +(Math.abs(a - b) < EPS), '≠': (a, b) => +(Math.abs(a - b) >= EPS),
  and: (a, b) => +(a > 0 && b > 0), or: (a, b) => +(a > 0 || b > 0), xor: (a, b) => +((a > 0) !== (b > 0)),
};
export const CONTROL_OPS = new Set(['>', '≥', '<', '≤', '=', '≠', 'and', 'or', 'xor']);
export const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 1x1 cube E0 = fn(W0, N0 + knob). N0 starts disabled; output takes W0's type unless `control`.
export function binaryCube({ type, name, synonyms, symbol, help, fn, def, knobName, control = false, params, variants }) {
  return {
    type, name, category: 'math', synonyms, symbol, help, params, variants,
    ports: () => ({ W: ['any'], N: [off('any')], E: [control ? 'control' : same('W0')] }),
    knobs: () => [knob(0, 0, { name: knobName, min: -10, max: 10, def, step: 0.01, ui: 'number', soft: true, fmt: v => (v === Infinity ? '∞' : v === -Infinity ? '-∞' : +v.toFixed(3) + '') })],
    process(c, n) {
      const f = typeof fn === 'function' ? fn : fn(c), W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
      for (let i = 0; i < n; i++) E[i] = finite(f(W[i], N[i] + kv(k0, k1, i / n)));
    },
  };
}
