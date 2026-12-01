import { svg } from '../lib.js';

export default {
  type: 'oscillators/saw', name: 'Saw', category: 'oscillators',
  synonyms: ['sawtooth', 'waveshaper', 'ramp'],
  symbol: svg('<path d="M3 18 12 6v12l9-12"/>'),
  help: 'Waveshaper: turns a phase on W into a rising sawtooth on E. A phase of 0 (off) gives 0.',
  ports: () => ({ W: ['note'], E: ['audio'] }),
  process(c, n) {
    const W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) { const x = W[i]; E[i] = x === 0 ? 0 : 2 * x - 1; }
  },
};
