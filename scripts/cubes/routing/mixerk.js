import { fill, knob, fmt, dbToGain, svg, same } from '../lib.js';

export default {
  type: 'routing/mixerk', name: 'Mixer ×K', category: 'routing',
  synonyms: ['mixer', 'sum', 'gain', 'channels', 'fader', 'multi'],
  symbol: svg('<path d="M6 5v14M12 5v14M18 5v14" opacity=".5"/><rect x="4" y="13" width="4" height="3" fill="currentColor"/><rect x="10" y="7" width="4" height="3" fill="currentColor"/><rect x="16" y="10" width="4" height="3" fill="currentColor"/>'),
  help: 'Several mixer channels in one cube: each W input has its own gain; all of them are summed with N onto S. Each W also passes to its E.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  size: { w: 1, h: 4 }, resize: { w: [1, 1], h: [2, 16] },
  ports: c => ({ W: fill(c.h, 'audio'), N: ['audio'], E: fill(c.h, i => same('W' + i)), S: ['audio'] }),
  knobs: c => fill(c.h, i => knob(0, i, { name: 'gain', min: -60, max: 12, def: 0, step: 0.1, unit: 'dB', fmt: fmt.db })),
  process(c, n) {
    const N = c.N[0], S = c.S[0], g0 = c.k0.map(dbToGain), g1 = c.k.map(dbToGain);
    for (let k = 0; k < c.h; k++) c.E[k].set(c.W[k].subarray(0, n));
    for (let i = 0; i < n; i++) {
      let s = N[i];
      for (let k = 0; k < c.h; k++) s += c.W[k][i] * (g0[k] + (g1[k] - g0[k]) * (i / n));
      S[i] = s;
    }
  },
};
