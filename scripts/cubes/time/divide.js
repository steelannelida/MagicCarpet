import { port, knob, isTrigger, fmt, svgText } from '../lib.js';

export default {
  type: 'time/divide', name: 'Ramp ÷K', category: 'time',
  synonyms: ['divide', 'slower', 'clock divider', 'bar', 'count'],
  symbol: svgText('÷K', 11),
  help: 'Makes one ramp out of K ramps on W (beats to bars): each restart of W moves on one part, and E runs 0 to 1 over K restarts. Stopping W resets the count.',
  ports: () => ({ W: [port('ramp')], E: [port('ramp')] }),
  knobs: () => [knob(0, 0, { name: 'K', min: 1, max: 64, def: 4, step: 1, scale: 'int', fmt: fmt.int })],
  init: () => ({ prev: 0, count: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], K = Math.round(c.k[0]);
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) {
        if (st.prev > 0 && isTrigger(st.prev, x)) st.count = (st.count + 1) % K;
        if (st.count >= K) st.count = 0;
        E[i] = (st.count + x) / K;
      } else { st.count = 0; E[i] = 0; }
      st.prev = x;
    }
  },
};
