import { port, knob, fill, dbToGain, fmt, svg } from '../lib.js';

// Audio out: each row feeds the speakers (row 0 left, row 1 right, row 2 left again, ...).
export default {
  type: 'io/out', name: 'Audio out', category: 'io',
  synonyms: ['output', 'speaker', 'speakers', 'master', 'dac', 'sound'],
  symbol: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4.2 4.2 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'),
  help: 'Sends audio to the speakers: the top row goes left, the next right, then alternating. Each row has its own gain. The audio also passes on to E.',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [1, 8] },
  toggle: 'off = silent, W still passes to E',
  ports: c => ({ W: fill(c.h, 'audio') }),
  knobs: c => fill(c.h, i => knob(0, i, { name: 'gain', min: -60, max: 12, def: 0, step: 0.5, unit: 'dB', fmt: fmt.db })),
  process(c, n, ctx) {
    for (let r = 0; r < c.h; r++) {
      const W = c.W[r], bus = ctx.outBus[r % 2];
      const g0 = dbToGain(c.k0[r]), g1 = dbToGain(c.k[r]);
      for (let i = 0; i < n; i++) bus[i] += W[i] * (g0 + (g1 - g0) * (i / n));
    }
  },
};
