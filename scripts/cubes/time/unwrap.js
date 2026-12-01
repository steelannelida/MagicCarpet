import { port, isTrigger, svg } from '../lib.js';

export default {
  type: 'time/unwrap', name: 'Ramp → count', category: 'time',
  synonyms: ['unwrap', 'count', 'counter', 'phase accumulate', 'ramp to number'],
  symbol: svg('<path d="M3 19L9 6v13l6-13v13l6-13"/>'),
  help: 'Counts the restarts of the ramp on W and adds the ramp itself: 0.5, then 1, 1.5 … 2.5 and so on. Stopping W (0) resets to 0.',
  ports: () => ({ W: [port('ramp')], E: [port('control')] }),
  init: () => ({ prev: 0, count: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) { if (st.prev > 0 && isTrigger(st.prev, x)) st.count++; E[i] = st.count + x; } else { st.count = 0; E[i] = 0; }
      st.prev = x;
    }
  },
};
