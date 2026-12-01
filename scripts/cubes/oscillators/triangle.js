import { knob, clamp, svg } from '../lib.js';

export default {
  type: 'oscillators/triangle', name: 'Triangle', category: 'oscillators',
  synonyms: ['tri', 'waveshaper', 'skew', 'ramp'],
  symbol: svg('<path d="M3 17 9 6l12 11"/>'),
  help: 'Waveshaper: turns a phase on W into a triangle on E. Skew moves the peak (0 = falling saw, 1 = rising saw); N adds to it. A phase of 0 gives 0.',
  ports: () => ({ W: ['note'], N: ['control'], E: ['audio'] }),
  knobs: () => [knob(0, 0, { name: 'skew', min: 0, max: 1, def: 0.5, step: 0.01 })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x === 0) { E[i] = 0; continue; }
      const s = clamp(k0 + (k1 - k0) * (i / n) + N[i], 0.001, 0.999);
      E[i] = x < s ? -1 + 2 * x / s : 1 - 2 * (x - s) / (1 - s);
    }
  },
};
