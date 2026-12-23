import { knob, svg, same } from '../lib.js';

export default {
  type: 'routing/ab', name: 'A/B mix', category: 'routing',
  synonyms: ['dry wet', 'blend', 'crossfade', 'mix', 'balance', 'wet'],
  symbol: svg('<path d="M3 7h6l6 5M3 17h6l6-5M15 12h6"/>'),
  help: 'Blends two signals: E = mix · N + (1 − mix) · W. At 0 only W is heard, at 1 only N - handy as a dry/wet control.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  ports: () => ({ W: ['any'], N: ['any'], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'mix', min: 0, max: 1, def: 0.5, step: 0.01 })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], m0 = c.k0[0], m1 = c.k[0];
    for (let i = 0; i < n; i++) { const m = m0 + (m1 - m0) * (i / n); E[i] = m * N[i] + (1 - m) * W[i]; }
  },
};
