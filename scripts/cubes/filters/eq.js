import { knob, clamp, fmt, svg } from '../lib.js';
import { cutoffAt, moving, flush } from './util.js';

const SHAPES = ['peak', 'lowshelf', 'highshelf'];
const SYM = {
  peak: '<path d="M3 15h5c2 0 2-8 4-8s2 8 4 8h5"/>',
  lowshelf: '<path d="M3 7h6c3 0 3 8 6 8h6"/>',
  highshelf: '<path d="M3 15h6c3 0 3-8 6-8h6"/>',
};

export default {
  type: 'filters/eq', name: 'Parametric EQ', category: 'filters',
  synonyms: ['eq', 'equalizer', 'parametric', 'peak', 'bell', 'shelf', 'tone', 'filter'],
  symbol: c => svg(SYM[(c && c.params && c.params.shape) || 'peak']),
  help: 'One parametric EQ band (2-pole, trapezoidal SVF): freq, gain in dB and Q. N0 adds octaves to freq, N1 adds dB to gain, N2 adds to Q. Shape: peak (bell), low shelf, high shelf. 0 dB is transparent.',
  size: { w: 3, h: 1 },
  params: [
    { key: 'shape', name: 'shape', type: 'enum', def: 'peak', options: [{ value: 'peak', label: 'peak' }, { value: 'lowshelf', label: 'low shelf' }, { value: 'highshelf', label: 'high shelf' }] },
  ],
  variants: [
    { name: 'Parametric EQ', params: { shape: 'peak' }, synonyms: ['peak', 'bell'] },
    { name: 'Low shelf EQ', params: { shape: 'lowshelf' }, synonyms: ['low shelf', 'bass'] },
    { name: 'High shelf EQ', params: { shape: 'highshelf' }, synonyms: ['high shelf', 'treble'] },
  ],
  ports: () => ({ W: ['audio'], N: ['control', 'control', 'control'], E: ['audio'], S: [null, null, null] }),
  knobs: () => [
    knob(0, 0, { name: 'freq', unit: 'Hz', min: 10, max: 20000, def: 1000, step: 1, scale: 'log', fmt: fmt.hz }),
    knob(1, 0, { name: 'gain', unit: 'dB', min: -24, max: 24, def: 0, step: 0.1, fmt: v => v.toFixed(1) }),
    knob(2, 0, { name: 'Q', min: 0.1, max: 20, def: 0.707, step: 0.01, scale: 'log', fmt: v => v.toFixed(2) }),
  ],
  init: () => ({ ic1: 0, ic2: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], N0 = c.N[0], N1 = c.N[1], N2 = c.N[2];
    const shape = c.params.shape || 'peak';
    const dyn = c.Nc[0] || c.Nc[1] || c.Nc[2] || moving(c, 0) || moving(c, 1) || moving(c, 2), pi = Math.PI / c.sr;
    let a1 = 0, a2 = 0, a3 = 0, m0 = 1, m1 = 0, m2 = 0;
    const at = (j, i, N) => c.k0[j] + (c.k[j] - c.k0[j]) * (i / n) + N[i];
    const coef = i => {
      const fc = cutoffAt(c, i, n, N0);
      const dB = clamp(at(1, i, N1), -60, 60), Q = clamp(at(2, i, N2), 0.1, 1000);
      const A = Math.pow(10, dB / 40);
      let g = Math.tan(pi * fc), k = 1 / Q;
      m0 = 1; m1 = 0; m2 = 0;
      if (shape === 'peak') { k = 1 / (Q * A); m1 = k * (A * A - 1); }
      else if (shape === 'lowshelf') { g /= Math.sqrt(A); m1 = k * (A - 1); m2 = A * A - 1; }
      else { g *= Math.sqrt(A); m0 = A * A; m1 = k * (1 - A) * A; m2 = 1 - A * A; }
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    };
    if (!dyn) coef(0);
    let ic1 = st.ic1, ic2 = st.ic2;
    for (let i = 0; i < n; i++) {
      if (dyn) coef(i);
      const x = W[i], v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      const y = m0 * x + m1 * v1 + m2 * v2;
      E[i] = y === y && y < 1e9 && y > -1e9 ? y : 0;
    }
    st.ic1 = ic1 === ic1 && Math.abs(ic1) < 1e9 ? flush(ic1) : 0;
    st.ic2 = ic2 === ic2 && Math.abs(ic2) < 1e9 ? flush(ic2) : 0;
  },
};
