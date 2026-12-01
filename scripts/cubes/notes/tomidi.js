import { phaseInc, ftom, finite, svgText } from '../lib.js';

export default {
  type: 'notes/tomidi', name: 'Note → MIDI', category: 'notes',
  synonyms: ['midi', 'pitch', 'note number', 'semitone', 'convert'],
  symbol: svgText('♪#', 13),
  help: 'Converts a note on W to its MIDI note number on E (A4 = 69). While there is no note (W = 0), E is 0.',
  ports: () => ({ W: ['note'], E: ['control'] }),
  init: () => ({ prev: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i], f = x > 0 ? phaseInc(st.prev, x) * c.sr : 0;
      E[i] = f > 0 ? finite(ftom(f)) : 0;
      st.prev = x;
    }
  },
};
