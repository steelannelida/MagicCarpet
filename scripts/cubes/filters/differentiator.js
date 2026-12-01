import { knob, finite, svg } from '../lib.js';

export default {
  type: 'filters/differentiator', name: 'Differentiator', category: 'filters',
  synonyms: ['derivative', 'slope', 'rate of change', 'edge', 'diff'],
  symbol: svg('<path d="M3 18 12 6l9 12"/>'),
  help: 'Outputs how fast W changes: (W − previous W) × sample rate × scale. Use a small scale (default 0.001) to bring audio-rate slopes back to a sensible size.',
  ports: () => ({ W: ['any'], E: ['control'] }),
  knobs: () => [knob(0, 0, { name: 'scale', min: 1e-5, max: 10, def: 0.001, step: 0.0001, scale: 'log', fmt: v => +v.toPrecision(3) + '' })],
  init: () => ({ prev: 0, started: false }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    let prev = st.started ? st.prev : W[0];
    st.started = true;
    for (let i = 0; i < n; i++) {
      E[i] = finite((W[i] - prev) * c.sr * (k0 + (k1 - k0) * (i / n)));
      prev = W[i];
    }
    st.prev = prev;
  },
};
