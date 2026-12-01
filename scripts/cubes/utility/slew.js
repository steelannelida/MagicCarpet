import { same, knob, fmt, finite, svg } from '../lib.js';

export default {
  type: 'utility/slew', name: 'Slope limiter', category: 'utility',
  synonyms: ['slew', 'lag', 'glide', 'portamento', 'smooth', 'rate limit'],
  symbol: svg('<path d="M3 18h5l8-12h5" /><path d="M3 18v-6h5" stroke-width="1" opacity=".5"/>'),
  help: 'E follows W but can change by at most the given rate per second: steps become ramps, fast signals are smoothed.',
  ports: () => ({ W: ['any'], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'rate', min: 0.01, max: 100000, def: 10, scale: 'log', unit: '/s', fmt: fmt.num })],
  init: () => ({ y: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const m = (c.k0[0] + (c.k[0] - c.k0[0]) * (i / n)) / c.sr, d = W[i] - st.y;
      st.y = finite(d > m ? st.y + m : d < -m ? st.y - m : W[i]);
      E[i] = st.y;
    }
  },
};
