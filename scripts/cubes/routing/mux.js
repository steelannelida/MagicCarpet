import { fill, knob, svg, same } from '../lib.js';

export const thresholdKnobs = c => fill(c.h - 1, i => knob(0, i, { name: 't' + i, min: 0, max: 1, def: (i + 1) / c.h, step: 0.01, ui: 'number', soft: true }));
export const pick = (c, x) => { let k = 0; for (let i = 0; i < c.h - 1; i++) if (c.k[i] <= x) k++; return k; };

export default {
  type: 'routing/mux', name: 'Multiplexer', category: 'routing',
  synonyms: ['mux', 'select', 'switch', 'choose', 'selector', 'multiplexer'],
  symbol: svg('<path d="M4 5h4l6 7h7M4 12h4l6 0M4 19h4l6-7" /><path d="M14 12h7"/>'),
  help: 'Picks one of the W inputs for E. The control on N is compared to the thresholds: its value selects the input (index = number of thresholds at or below N).',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [2, 16] },
  ports: c => ({ W: fill(c.h, 'any'), N: ['control'], E: fill(c.h, i => (i ? 'control' : same('W0'))) }),
  knobs: thresholdKnobs,
  process(c, n) {
    const N = c.N[0], E = c.E[0];
    for (let i = 1; i < c.h; i++) c.E[i].fill(0, 0, n);
    for (let i = 0; i < n; i++) E[i] = c.W[pick(c, N[i])][i];
  },
  bypass(c, n) { for (let i = 0; i < c.h; i++) c.E[i].fill(0, 0, n); },
};
