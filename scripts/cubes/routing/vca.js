import { knob, fmt, finite, same, svg } from '../lib.js';

// Voltage-controlled amplifier: N is a linear level (an envelope), the knob a fixed gain in dB.
export default {
  type: 'routing/vca', name: 'VCA', category: 'routing',
  synonyms: ['amplifier', 'envelope', 'multiply', 'ring', 'level', 'volume', 'amp'],
  symbol: svg('<path d="M5 6l14 6-14 6z"/><path d="M12 3v5"/>'),
  help: 'Amplifier driven by a level: E = W × N × gain. Put an envelope on N. With nothing on N the cube is silent.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  ports: () => ({ W: ['any'], N: ['level'], E: [same('W0', 'audio')] }),
  knobs: () => [knob(0, 0, { name: 'gain', min: -60, max: 24, def: 0, step: 0.1, unit: 'dB', fmt: fmt.db })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const db = k0 + (k1 - k0) * (i / n);
      E[i] = db <= -60 ? 0 : finite(W[i] * N[i] * Math.pow(10, db / 20));
    }
  },
};
