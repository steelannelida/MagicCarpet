import { knob, clamp, finite, isTrigger, svg } from '../lib.js';

export default {
  type: 'filters/integrator', name: 'Integrator', category: 'filters',
  synonyms: ['accumulator', 'sum', 'ramp', 'running total', 'integrate'],
  symbol: svg('<path d="M14 4c-3 0-3 2-3 6v4c0 4 0 6-3 6"/>'),
  help: 'Running total of W: adds W × gain ÷ sample rate every sample. A trigger on N resets it to 0. The total is limited to ±1,000,000.',
  ports: () => ({ W: ['any'], N: ['control'], E: ['control'] }),
  knobs: () => [knob(0, 0, { name: 'gain', min: 0.001, max: 1000, def: 1, step: 0.001, scale: 'log', fmt: v => +v.toPrecision(3) + '' })],
  init: () => ({ y: 0, pn: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    let y = st.y, pn = st.pn;
    for (let i = 0; i < n; i++) {
      if (isTrigger(pn, N[i])) y = 0;
      pn = N[i];
      y = clamp(finite(y + W[i] * (k0 + (k1 - k0) * (i / n)) / c.sr), -1e6, 1e6);
      E[i] = y;
    }
    st.y = y; st.pn = pn;
  },
  bypass(c, n) { c.state.y = 0; c.state.pn = 0; c.E[0].set(c.Wr[0].subarray(0, n)); c.S[0].set(c.Nr[0].subarray(0, n)); },
};
