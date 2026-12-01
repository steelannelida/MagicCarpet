// Shared factory for the memoryless shapers: y = f(W0 · gain), gain from the drive knob (dB) plus N0 (dB).
import { knob, same, clamp, finite } from '../lib.js';

export const shaper = ({ name, synonyms, symbol, help, f, drive = 0 }) => ({
  type: 'shapers/' + name.toLowerCase().replace(/\s+/g, ''), name, category: 'shapers', synonyms, symbol, help,
  ports: () => ({ W: ['any'], N: [{ type: 'control' }], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'drive', unit: 'dB', min: -24, max: 48, def: drive, step: 0.1, fmt: v => v.toFixed(1) + ' dB' })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const db = clamp(k0 + (k1 - k0) * (i / n) + N[i], -120, 120);
      E[i] = finite(f(W[i] * Math.pow(10, db / 20)));
    }
  },
});

