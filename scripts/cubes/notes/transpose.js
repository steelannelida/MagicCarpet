import { knob, wrap01, phaseInc, fmt, svg } from '../lib.js';

// Transpose: re-phases the note on W at a shifted pitch (semitones + cents, plus modulation from N).
export default {
  type: 'notes/transpose', name: 'Transpose', category: 'notes',
  synonyms: ['pitch shift', 'semitones', 'cents', 'detune', 'octave', 'vibrato', 'shift'],
  symbol: svg('<ellipse cx="8" cy="17" rx="3.2" ry="2.3" transform="rotate(-20 8 17)" fill="currentColor"/><path d="M11 16V6"/><path d="M16 11l3-4 3 4M19 7v10" />'),
  help: 'Shifts the note on W by semitones and cents. N0 adds semitones (e.g. vibrato), N1 adds cents. The new note restarts when the input note turns on.',
  size: { w: 2, h: 1 },
  ports: () => ({ W: ['note'], N: ['control', 'control'], E: ['note'], S: [null, null] }),
  knobs: () => [
    knob(0, 0, { name: 'semitones', min: -48, max: 48, def: 0, step: 1, unit: 'st', ui: 'number', fmt: fmt.int }),
    knob(1, 0, { name: 'cents', min: -100, max: 100, def: 0, step: 1, unit: 'ct', ui: 'number', fmt: fmt.int }),
  ],
  init: () => ({ phase: 0, pw: 0 }),
  process(c, n) {
    const s = c.state, W = c.W[0], N0 = c.N[0], N1 = c.N[1], E = c.E[0];
    const a0 = c.k0[0], a1 = c.k[0], b0 = c.k0[1], b1 = c.k[1];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x <= 0) { s.phase = 0; E[i] = 0; }
      else {
        const t = i / n, semi = a0 + (a1 - a0) * t + (b0 + (b1 - b0) * t + N1[i]) / 100 + N0[i];
        const inc = phaseInc(s.pw, x) * Math.pow(2, semi / 12);
        s.phase = wrap01(s.pw <= 0 ? inc : s.phase + inc);
        E[i] = s.phase;
      }
      s.pw = x;
    }
  },
};
