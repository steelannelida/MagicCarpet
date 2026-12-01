import { knob, clamp, fmt, svg } from '../lib.js';
import { cutoffAt, moving, flush } from './util.js';

const MODES = ['lowpass', 'highpass', 'bandpass', 'notch', 'allpass', 'lowshelf', 'highshelf', 'peak'];
const SYM = {
  lowpass: '<path d="M3 8h9c3 0 3 3 4 6l2 4"/>', highpass: '<path d="M21 8h-9c-3 0-3 3-4 6l-2 4"/>',
  bandpass: '<path d="M3 18c4 0 5-12 9-12s5 12 9 12"/>', notch: '<path d="M3 7h5c2 0 2 11 4 11s2-11 4-11h5"/>',
  allpass: '<path d="M3 12h18M7 8v8M17 8v8"/>', lowshelf: '<path d="M3 7h6c3 0 3 8 6 8h6"/>',
  highshelf: '<path d="M3 15h6c3 0 3-8 6-8h6"/>', peak: '<path d="M3 15h5c2 0 2-8 4-8s2 8 4 8h5"/>',
};
const lbl = m => ({ lowshelf: 'low shelf', highshelf: 'high shelf' }[m] || m);

export default {
  type: 'filters/svf', name: 'SVF', category: 'filters',
  synonyms: ['state variable', 'filter', 'multimode', 'resonant', 'lowpass', 'highpass', 'bandpass', 'notch', 'shelf', 'eq', 'peak', 'bell', 'cytomic'],
  symbol: c => svg(SYM[(c && c.params && c.params.mode) || 'lowpass']),
  help: 'Multimode resonant filter (state variable, stable under fast modulation). Knobs: cutoff (N0 = octaves) and Q (N1 adds to Q). Shelves and peak use the gain; 4 and 8 poles cascade identical sections.',
  size: { w: 2, h: 1 },
  params: [
    { key: 'mode', name: 'mode', type: 'enum', def: 'lowpass', options: MODES.map(m => ({ value: m, label: lbl(m) })) },
    { key: 'gain', name: 'gain (shelf/peak)', type: 'number', def: 6, min: -24, max: 24, step: 0.5 },
    { key: 'poles', name: 'poles', type: 'enum', def: 2, options: [2, 4, 8].map(v => ({ value: v, label: String(v) })) },
  ],
  variants: [
    ...MODES.map(m => ({ name: m === 'lowpass' ? 'Lowpass' : lbl(m)[0].toUpperCase() + lbl(m).slice(1), params: { mode: m }, synonyms: [m, 'filter'] })),
    { name: 'Lowpass 4-pole', params: { mode: 'lowpass', poles: 4 }, synonyms: ['24 db', 'ladder'] },
    { name: 'Lowpass 8-pole', params: { mode: 'lowpass', poles: 8 }, synonyms: ['48 db', 'steep'] },
  ],
  ports: () => ({ W: ['audio'], N: ['control', 'control'], E: ['audio'], S: [null, null] }),
  knobs: () => [
    knob(0, 0, { name: 'cutoff', unit: 'Hz', min: 10, max: 20000, def: 1000, step: 1, scale: 'log', fmt: fmt.hz }),
    knob(1, 0, { name: 'Q', min: 0.5, max: 20, def: 0.707, step: 0.01, scale: 'log', fmt: v => v.toFixed(2) }),
  ],
  init: () => ({ ic1: new Float64Array(4), ic2: new Float64Array(4) }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], N0 = c.N[0], N1 = c.N[1];
    const mode = c.params.mode || 'lowpass', secs = Math.max(1, Math.min(4, (c.params.poles || 2) >> 1));
    const A = Math.pow(10, (c.params.gain === undefined ? 6 : c.params.gain) / 40);
    const dyn = c.Nc[0] || c.Nc[1] || moving(c, 0) || moving(c, 1), pi = Math.PI / c.sr;
    let a1 = 0, a2 = 0, a3 = 0, k = 1, m0 = 0, m1 = 0, m2 = 0;
    const coef = (fc, Q) => {
      let g = Math.tan(pi * fc);
      k = 1 / Q; m0 = 0; m1 = 0; m2 = 0;
      switch (mode) {
        case 'lowpass': m2 = 1; break;
        case 'highpass': m0 = 1; m1 = -k; m2 = -1; break;
        case 'bandpass': m1 = k; break;   // unity gain at the cutoff
        case 'notch': m0 = 1; m1 = -k; break;
        case 'allpass': m0 = 1; m1 = -2 * k; break;
        case 'peak': k = 1 / (Q * A); m0 = 1; m1 = k * (A * A - 1); break;
        case 'lowshelf': g /= Math.sqrt(A); m0 = 1; m1 = k * (A - 1); m2 = A * A - 1; break;
        case 'highshelf': g *= Math.sqrt(A); m0 = A * A; m1 = k * (1 - A) * A; m2 = 1 - A * A; break;
      }
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    };
    const Q = i => clamp(c.k0[1] + (c.k[1] - c.k0[1]) * (i / n) + N1[i], 0.1, 1000);
    if (!dyn) coef(cutoffAt(c, 0, n, N0), Q(0));
    const { ic1, ic2 } = st;
    for (let i = 0; i < n; i++) {
      if (dyn) coef(cutoffAt(c, i, n, N0), Q(i));
      let x = W[i];
      for (let s = 0; s < secs; s++) {
        const v3 = x - ic2[s], v1 = a1 * ic1[s] + a2 * v3, v2 = ic2[s] + a2 * ic1[s] + a3 * v3;
        ic1[s] = 2 * v1 - ic1[s]; ic2[s] = 2 * v2 - ic2[s];
        x = m0 * x + m1 * v1 + m2 * v2;
      }
      E[i] = x === x && x < 1e9 && x > -1e9 ? x : 0;
    }
    for (let s = 0; s < 4; s++) {   // flush denormals; recover from any blow-up
      ic1[s] = ic1[s] === ic1[s] && Math.abs(ic1[s]) < 1e9 ? flush(ic1[s]) : 0;
      ic2[s] = ic2[s] === ic2[s] && Math.abs(ic2[s]) < 1e9 ? flush(ic2[s]) : 0;
    }
  },
};
