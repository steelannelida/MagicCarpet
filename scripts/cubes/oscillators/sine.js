import { TAU, svg } from '../lib.js';

export default {
  type: 'oscillators/sine', name: 'Sine', category: 'oscillators',
  synonyms: ['sin', 'waveshaper', 'sine wave', 'tone'],
  symbol: svg('<path d="M3 12c2.2-7 4.8-7 7 0s4.8 7 7 0 2.4-3.6 4-3.6"/>'),
  help: 'Waveshaper: turns a phase (a note, or any (0,1] ramp) on W into a sine wave on E. A phase of 0 (off) gives 0.',
  ports: () => ({ W: ['note'], E: ['audio'] }),
  process(c, n) {
    const W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) { const x = W[i]; E[i] = x === 0 ? 0 : Math.sin(TAU * x); }
  },
};
