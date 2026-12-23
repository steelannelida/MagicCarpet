import { phaseInc, wrap01, svg } from '../lib.js';

export default {
  type: 'notes/legato', name: 'Legato', category: 'notes',
  synonyms: ['hold', 'sustain', 'drone', 'keep', 'mono', 'tie'],
  symbol: svg('<ellipse cx="5" cy="17" rx="2.4" ry="1.8" fill="currentColor"/><ellipse cx="19" cy="13" rx="2.4" ry="1.8" fill="currentColor"/><path d="M5 12c4-5 10-5 14-3"/>'),
  help: 'Keeps the last note sounding until the next one arrives: silences on W are filled with the last pitch, and new notes change pitch without restarting the phase.',
  ports: () => ({ W: ['note'], E: ['note'] }),
  init: () => ({ prev: 0, inc: 0, phase: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) st.inc = phaseInc(st.prev, x);
      if (st.inc > 0) { st.phase = wrap01(st.phase + st.inc); E[i] = st.phase; } else E[i] = 0;
      st.prev = x;
    }
  },
};
