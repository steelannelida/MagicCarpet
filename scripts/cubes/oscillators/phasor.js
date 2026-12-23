import { knob, wrap01, phaseInc, isTrigger, fmt, svg } from '../lib.js';

export default {
  type: 'oscillators/phasor', name: 'Phasor', category: 'oscillators',
  synonyms: ['rephase', 'hard sync', 'sync', 'ratio', 'multiplier', 'harmonic'],
  symbol: svg('<path d="M3 19 11 5v14L21 5"/>'),
  help: 'Re-phaser: makes a new phase from the note on W running at W × ratio. The phase carries on through silences; a note on N hard-syncs it, restarting it whenever N starts or wraps.',
  ports: () => ({ W: ['note'], N: ['note'], E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'ratio', min: 0.125, max: 16, def: 1, step: 0.001, scale: 'log', fmt: fmt.x })],
  init: () => ({ phase: 0, pw: 0, pn: 0 }),
  process(c, n) {
    const s = c.state, W = c.W[0], N = c.N[0], E = c.E[0], r0 = c.k0[0], r1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const x = W[i], v = N[i];
      if (isTrigger(s.pn, v)) s.phase = 0;
      if (x <= 0) E[i] = 0;
      else {
        // After silence a note's first value is its first increment, so phaseInc covers both cases.
        s.phase = wrap01(s.phase + phaseInc(s.pw, x) * (r0 + (r1 - r0) * (i / n)));
        E[i] = s.phase;
      }
      s.pw = x; s.pn = v;
    }
  },
};
