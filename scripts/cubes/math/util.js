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
export function binaryCube({ type, name, synonyms, symbol, help, fn, fnOf, def, knobName, control = false, params, variants }) {
  return {
    type, name, category: 'math', synonyms, symbol, help, params, variants,
    ports: () => ({ W: ['any'], N: [off('any')], E: [control ? 'level' : same('W0')] }),
    knobs: () => [knob(0, 0, { name: knobName, min: -10, max: 10, def, step: 0.01, ui: 'number', soft: true, fmt: v => (v === Infinity ? '∞' : v === -Infinity ? '-∞' : +v.toFixed(3) + '') })],
    process(c, n) {
      const f = fnOf ? fnOf(c) : fn, W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
      for (let i = 0; i < n; i++) E[i] = finite(f(W[i], N[i] + kv(k0, k1, i / n)));
    },
  };
}

// ---- piecewise maps (breakpoints, curve). Knobs are laid out as x_0..x_{K-1}, y_0..y_{K-1}[, curve_0..curve_{K-2}].
export const pointKnobs = (K, curve) => {
  const nm = (p, j) => p + (j + 1), num = { ui: 'number', soft: true, step: 0.01, min: -10, max: 10 };
  const out = [];
  for (let j = 0; j < K; j++) out.push(knob(j, 0, { ...num, name: nm('x', j), def: j / (K - 1) }));
  for (let j = 0; j < K; j++) out.push(knob(j, 1, { ...num, name: nm('y', j), def: j / (K - 1) }));
  if (curve) for (let j = 0; j < K - 1; j++) out.push(knob(j, 2, { name: nm('curve', j), min: -1, max: 1, def: 0, step: 0.01 }));
  return out;
};
// Points sorted by x (ties keep order); cs[j] shapes the segment from point j to j+1 (0 for the last point).
export function sortedPoints(k, K, curve) {
  const idx = Array.from({ length: K }, (_, j) => j).sort((a, b) => k[a] - k[b] || a - b);
  return { xs: idx.map(j => k[j]), ys: idx.map(j => k[K + j]), cs: idx.map(j => (curve && j < K - 1 ? k[2 * K + j] : 0)) };
}
export const shape = (t, c) => (c >= 0 ? Math.pow(t, 1 + 4 * c) : 1 - Math.pow(1 - t, 1 - 4 * c));
// Points [[x, y, bend?]] (unsorted is fine): y at x, each segment shaped by its left point's bend.
export function mapCurve(pts, x) {
  const p = pts.slice().sort((a, b) => a[0] - b[0]), n = p.length;
  if (!n) return 0;
  if (!(x > p[0][0])) return p[0][1];
  if (x >= p[n - 1][0]) return p[n - 1][1];
  let j = 0;
  while (p[j + 1][0] <= x) j++;
  const t = (x - p[j][0]) / (p[j + 1][0] - p[j][0]);
  return p[j][1] + (p[j + 1][1] - p[j][1]) * shape(t, p[j][2] || 0);
}
export function mapPoints(p, x) {
  const { xs, ys, cs } = p, K = xs.length;
  if (!(x > xs[0])) return ys[0];
  if (x >= xs[K - 1]) return ys[K - 1];
  let j = 0;
  while (xs[j + 1] <= x) j++;
  const t = (x - xs[j]) / (xs[j + 1] - xs[j]);
  return ys[j] + (ys[j + 1] - ys[j]) * shape(t, cs[j]);
}
