import { knob, fmt, dbToGain, finite, same, svg } from '../lib.js';

// Gain in dB: knob plus N (in dB). At the knob's minimum the cube is silent whatever N says.
export default {
  type: 'routing/gain', name: 'Gain', category: 'routing',
  synonyms: ['amp', 'amplifier', 'vca', 'volume', 'level', 'attenuator', 'db'],
  symbol: svg('<path d="M5 6l14 6-14 6z"/>'),
  help: 'Amplifier in dB: E = W × gain, where gain is the knob plus N (both in dB). The knob at its minimum (−inf) mutes.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  ports: () => ({ W: ['any'], N: ['level'], E: [same('W0', 'audio')] }),
  knobs: () => [knob(0, 0, { name: 'gain', min: -60, max: 24, def: 0, step: 0.1, unit: 'dB', fmt: fmt.db })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    const mute = k1 <= -60 && k0 <= -60;
    for (let i = 0; i < n; i++) {
      if (mute) { E[i] = 0; continue; }
      const db = k0 + (k1 - k0) * (i / n) + N[i];
      E[i] = finite(W[i] * (db <= -120 ? 0 : Math.pow(10, db / 20)));
    }
  },
};
