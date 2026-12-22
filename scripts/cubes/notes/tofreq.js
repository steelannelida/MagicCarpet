import { phaseInc, svgText } from '../lib.js';

export default {
  type: 'notes/tofreq', name: 'Note → frequency', category: 'notes',
  synonyms: ['frequency', 'hz', 'pitch', 'convert', 'cv'],
  symbol: svgText('♪Hz', 10),
  help: 'Converts a note on W to its frequency in Hz on E. While there is no note (W = 0), E is 0.',
  ports: () => ({ W: ['note'], E: ['level'] }),
  init: () => ({ prev: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      E[i] = x > 0 ? phaseInc(st.prev, x) * c.sr : 0;
      st.prev = x;
    }
  },
};
