import { off, knob, svg } from '../lib.js';

export default {
  type: 'math/constant', name: 'Constant', category: 'math',
  synonyms: ['value', 'number', 'dc', 'offset', 'const'],
  symbol: svg('<path d="M4 9h16M4 15h16"/>'),
  help: 'Outputs a fixed number set by the knob, whatever arrives at W. Use it as a constant for other math cubes.',
  ports: () => ({ W: [off('any')], E: ['control'] }),
  knobs: () => [knob(0, 0, { name: 'value', min: -10, max: 10, def: 0, step: 0.01, ui: 'number', soft: true })],
  process(c, n) {
    const E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) E[i] = k0 + (k1 - k0) * (i / n);
  },
};
