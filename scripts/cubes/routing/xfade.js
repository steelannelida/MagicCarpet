import { fill, knob, svg, same } from '../lib.js';

export default {
  type: 'routing/xfade', name: 'Crossfade mux', category: 'routing',
  synonyms: ['crossfade', 'fade', 'morph', 'blend', 'mix', 'select', 'interpolate'],
  symbol: svg('<path d="M3 6h5l8 12h5M3 18h5l8-12h5"/>'),
  help: 'Like the multiplexer, but blends smoothly: the control on N sits between the knob positions, and E fades between the two neighbouring W inputs. Outside the range it holds the first or last input.',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [2, 16] },
  ports: c => ({ W: fill(c.h, 'any'), N: ['control'], E: fill(c.h, i => (i ? 'control' : same('W0'))) }),
  knobs: c => fill(c.h, i => knob(0, i, { name: 'p' + i, min: 0, max: 1, def: i / (c.h - 1), step: 0.01, ui: 'number', soft: true })),
  process(c, n) {
    const N = c.N[0], E = c.E[0], K = c.h, p = c.k;
    for (let i = 1; i < K; i++) c.E[i].fill(0, 0, n);
    for (let s = 0; s < n; s++) {
      const x = N[s];
      if (x <= p[0]) { E[s] = c.W[0][s]; continue; }
      let j = 0;
      while (j < K - 1 && x >= p[j + 1]) j++;
      if (j >= K - 1) { E[s] = c.W[K - 1][s]; continue; }
      const d = p[j + 1] - p[j], t = d > 0 ? (x - p[j]) / d : 1;
      E[s] = c.W[j][s] + (c.W[j + 1][s] - c.W[j][s]) * t;
    }
  },
  bypass(c, n) { for (let i = 0; i < c.h; i++) c.E[i].fill(0, 0, n); },
};
