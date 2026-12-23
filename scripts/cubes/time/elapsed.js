import { port, svg } from '../lib.js';

export default {
  type: 'time/elapsed', name: 'Time since on', category: 'time',
  synonyms: ['gate to time', 'elapsed', 'timer', 'stopwatch', 'since trigger', 'envelope trigger'],
  symbol: svg('<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4"/>'),
  help: 'Seconds since W became non-zero, as time on E (a gate or any signal turning on starts it). While W is 0, E is 0. Use it to start an envelope timer from a key.',
  ports: () => ({ W: ['any'], E: [port('time')] }),
  init: () => ({ prev: 0, t: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], dt = 1 / c.sr;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x !== 0) { if (st.prev === 0) st.t = 0; st.t += dt; E[i] = st.t; } else { st.t = 0; E[i] = 0; }
      st.prev = x;
    }
  },
};
