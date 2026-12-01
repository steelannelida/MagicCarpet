import { knob, finite, isTrigger, fmt, svg } from '../lib.js';

export default {
  type: 'oscillators/oscillator', name: 'Oscillator', category: 'oscillators',
  synonyms: ['lfo', 'phase', 'clock', 'free running', 'vco', 'phasor'],
  symbol: svg('<circle cx="12" cy="12" r="8"/><path d="M12 12 17 8"/>'),
  help: 'Free-running phase source, usable as LFO or audio oscillator: E is a phase (0,1] at knob + W Hz. Feed it to a waveshaper. N triggers reset the phase.',
  ports: () => ({ W: ['freq'], N: ['control'], E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'freq', unit: 'Hz', min: 0.01, max: 20000, def: 1, step: 0.01, scale: 'log', fmt: fmt.hz })],
  init: () => ({ phase: 0, pn: 0 }),
  process(c, n) {
    const s = c.state, W = c.W[0], N = c.N[0], E = c.E[0], f0 = c.k0[0], f1 = c.k[0], isr = 1 / c.sr;
    for (let i = 0; i < n; i++) {
      const v = N[i];
      if (isTrigger(s.pn, v)) s.phase = 0;
      s.pn = v;
      const f = finite(f0 + (f1 - f0) * (i / n) + W[i]);
      let p = s.phase + f * isr;
      p -= Math.floor(p);
      s.phase = p;
      E[i] = p === 0 ? 1 : p;
    }
  },
  bypass(c, n) { c.E[0].fill(0, 0, n); c.state.phase = 0; c.state.pn = 0; },
};
