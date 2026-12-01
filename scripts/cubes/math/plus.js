import { same, off, knob, finite, svgText } from '../lib.js';

export default {
  type: 'math/plus', name: 'Plus', category: 'math',
  synonyms: ['add', 'sum', 'offset', '+'],
  symbol: svgText('+', 18),
  help: 'E = W + N + knob. N starts disabled; the knob adds a constant (0 = pass W through).',
  ports: () => ({ W: ['any'], N: [off('any')], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'add', min: -10, max: 10, def: 0, step: 0.01, ui: 'number', soft: true })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) E[i] = finite(W[i] + N[i] + k0 + (k1 - k0) * (i / n));
  },
};
