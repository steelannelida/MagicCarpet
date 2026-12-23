import { knob, fmt, dbToGain, svg, same } from '../lib.js';

export default {
  type: 'routing/mixer', name: 'Mixer', category: 'routing',
  synonyms: ['sum', 'add', 'gain', 'level', 'volume', 'channel', 'fader'],
  symbol: svg('<path d="M12 3v18" opacity=".5"/><rect x="8.5" y="8" width="7" height="4" rx="1" fill="currentColor"/><path d="M5 21h14" />'),
  help: 'One mixer channel: W passes to E, and W times the gain is added to N and sent to S. Stack mixers vertically to sum several signals down the column.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  ports: () => ({ W: ['audio'], N: ['audio'], E: [same('W0')], S: ['audio'] }),
  knobs: () => [knob(0, 0, { name: 'gain', min: -60, max: 12, def: 0, step: 0.1, unit: 'dB', fmt: fmt.db })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], S = c.S[0], g0 = dbToGain(c.k0[0]), g1 = dbToGain(c.k[0]);
    for (let i = 0; i < n; i++) { E[i] = W[i]; S[i] = N[i] + W[i] * (g0 + (g1 - g0) * (i / n)); }
  },
};
