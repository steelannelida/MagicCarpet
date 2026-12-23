import { knob, wrap01, fmt, svg } from '../lib.js';

export default {
  type: 'oscillators/fm', name: 'FM operator', category: 'oscillators',
  synonyms: ['phase modulation', 'pm', 'fm', 'modulate', 'phase shift', 'operator'],
  symbol: svg('<path d="M3 12c3-8 6-8 9 0s6 8 9 0"/><path d="M12 3v4"/>'),
  help: 'Phase modulation: shifts the phase on W by N plus the knob (in cycles). Feed a waveshaper\'s output into N, scaled by the input gain, for FM sounds. While W is 0 (off), E is 0.',
  ports: () => ({ W: ['note'], N: ['level'], E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'shift', min: 0, max: 1, def: 0, step: 0.001, fmt: fmt.num })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) E[i] = W[i] > 0 ? wrap01(W[i] + N[i] + k0 + (k1 - k0) * (i / n)) : 0;
  },
};
