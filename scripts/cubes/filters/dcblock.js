import { knob, same, fmt, svg } from '../lib.js';
import { flush } from './util.js';

export default {
  type: 'filters/dcblock', name: 'DC block', category: 'filters',
  synonyms: ['dc offset', 'remove dc', 'highpass', 'dc filter', 'coupling'],
  symbol: svg('<path d="M3 8h8M11 8c1 6 3 8 10 8"/>'),
  help: 'Removes DC offset and very slow drift with a gentle high-pass (default 10 Hz). Output has the same type as W.',
  ports: () => ({ W: ['any'], E: [same('W0', 'audio')] }),
  knobs: () => [knob(0, 0, { name: 'cutoff', unit: 'Hz', min: 1, max: 200, def: 10, step: 0.1, scale: 'log', fmt: fmt.hz })],
  init: () => ({ s: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], pi = Math.PI / c.sr;
    let s = st.s;
    for (let i = 0; i < n; i++) {
      const g = Math.tan(pi * (c.k0[0] + (c.k[0] - c.k0[0]) * (i / n))), G = g / (1 + g);
      const x = W[i], v = (x - s) * G, lp = v + s;
      s = lp + v;
      E[i] = x - lp;
    }
    st.s = s === s && Math.abs(s) < 1e9 ? flush(s) : 0;
  },
};
