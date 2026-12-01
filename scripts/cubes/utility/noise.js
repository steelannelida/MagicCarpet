import { knob, rng, hash, svg } from '../lib.js';

export default {
  type: 'utility/noise', name: 'Noise', category: 'utility',
  synonyms: ['white noise', 'random', 'hiss', 'static'],
  symbol: svg('<path d="M3 12l1.5-5 1.5 9 1.5-11 1.5 13 1.5-8 1.5 5 1.5-10 1.5 12 1.5-6 1.5 3 1.5-6"/>'),
  help: 'White noise on E, scaled by the level knob. Deterministic: the same cube always makes the same noise.',
  ports: () => ({ E: ['audio'] }),
  knobs: () => [knob(0, 0, { name: 'level', min: 0, max: 1, def: 1, step: 0.01 })],
  init: c => ({ r: rng(hash(String(c.id))) }),
  process(c, n) {
    const E = c.E[0], r = c.state.r, k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) E[i] = (r() * 2 - 1) * (k0 + (k1 - k0) * (i / n));
  },
  bypass(c, n) { c.E[0].fill(0, 0, n); },
};
