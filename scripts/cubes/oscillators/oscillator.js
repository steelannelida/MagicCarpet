import { knob, finite, mtof, fmt, svg } from '../lib.js';

const NOTE = c => c && c.params && c.params.mode === 'note';

export default {
  type: 'oscillators/oscillator', name: 'Oscillator', category: 'oscillators',
  synonyms: ['lfo', 'phase', 'clock', 'free running', 'vco', 'phasor', 'note number to note', 'pitch'],
  symbol: svg('<circle cx="12" cy="12" r="8"/><path d="M12 12 17 8"/>'),
  help: 'Free-running phase source, usable as LFO or audio oscillator: E is a phase (0,1] at knob + W + N, in Hz or (note mode) as a MIDI note number. Feed it to a waveshaper.',
  ports: () => ({ W: ['level'], N: ['level'], E: ['note'] }),
  params: [{ key: 'mode', name: 'mode', type: 'enum', def: 'hz', options: [{ value: 'hz', label: 'Hz' }, { value: 'note', label: 'MIDI note' }] }],
  knobs: c => [NOTE(c)
    ? knob(0, 0, { name: 'note', min: 0, max: 127, def: 60, step: 1, soft: true, unit: 'note', fmt: fmt.note })
    : knob(0, 0, { name: 'freq', unit: 'Hz', min: 0.01, max: 20000, def: 1, step: 0.01, scale: 'log', fmt: fmt.hz })],
  variants: [
    { name: 'Oscillator', params: { mode: 'hz' }, synonyms: ['lfo'] },
    { name: 'Oscillator (note)', params: { mode: 'note' }, knobs: [60], synonyms: ['midi note', 'note number'] },
  ],
  init: () => ({ phase: 0 }),
  process(c, n) {
    const s = c.state, W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0], isr = 1 / c.sr, note = NOTE(c);
    for (let i = 0; i < n; i++) {
      const v = k0 + (k1 - k0) * (i / n) + W[i] + N[i];
      let p = s.phase + finite(note ? mtof(v) : v) * isr;
      p -= Math.floor(p);
      s.phase = p;
      E[i] = p === 0 ? 1 : p;
    }
  },
  bypass(c, n) { c.E[0].fill(0, 0, n); c.state.phase = 0; },
};
