import { port, svg } from '../lib.js';

export default {
  type: 'time/ramp2rt', name: 'Ramp → time', category: 'time',
  synonyms: ['ramp to real time', 'ramp to seconds', 'timer', 'elapsed'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20h18"/><path d="M15 20v-3"/>'),
  help: 'Turns a ramp on W into real time on E: the seconds since W became positive. While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('ramp')], E: [port('time')] }),
  init: () => ({ prev: 0, t: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], dt = 1 / c.sr;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) { if (st.prev <= 0) st.t = 0; st.t += dt; E[i] = st.t; } else { st.t = 0; E[i] = 0; }
      st.prev = x;
    }
  },
};
