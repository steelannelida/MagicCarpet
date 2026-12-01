import { port, knob, fill, dbToGain, fmt, svg } from '../lib.js';

// Audio in: one row per input channel (the app asks for the microphone only when a project has this cube).
export default {
  type: 'io/audio-in', name: 'Audio in', category: 'io',
  synonyms: ['input', 'microphone', 'mic', 'line in', 'adc', 'record'],
  symbol: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>'),
  help: 'Brings in sound from the microphone or audio input: one row per channel, each with its own gain. The browser asks for permission when a project uses it.',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [1, 8] },
  toggle: 'off = silent',
  ports: c => ({ E: fill(c.h, 'audio') }),
  knobs: c => fill(c.h, i => knob(0, i, { name: 'gain', min: -60, max: 12, def: 0, step: 0.5, unit: 'dB', fmt: fmt.db })),
  process(c, n, ctx) {
    for (let r = 0; r < c.h; r++) {
      const src = ctx.inBus[r], E = c.E[r];
      if (!src) { E.fill(0, 0, n); continue; }
      const g0 = dbToGain(c.k0[r]), g1 = dbToGain(c.k[r]);
      for (let i = 0; i < n; i++) E[i] = (src[i] || 0) * (g0 + (g1 - g0) * (i / n));
    }
  },
  bypass(c, n) { for (let r = 0; r < c.h; r++) c.E[r].fill(0, 0, n); },
};
