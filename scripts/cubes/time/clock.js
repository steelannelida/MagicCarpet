import { port, knob, clamp, svg } from '../lib.js';

// Clock: one (0,1] ramp per beat at the tempo (knob + N0), running while on.
export default {
  type: 'time/clock', name: 'Clock', category: 'time',
  synonyms: ['tempo', 'bpm', 'metronome', 'beat', 'timer'],
  symbol: svg('<circle cx="12" cy="13" r="8"/><path d="M12 13V8M12 13l3.5 2M9.5 3h5"/>'),
  help: 'Sends one ramp per beat down E at the tempo set by the knob (beats per minute). A signal on N adds to the tempo. Turn it off to stop; turning it on starts at the beginning of a beat.',
  toggle: 'off = stopped',
  ports: () => ({ N: [port('control', { name: 'BPM' })], E: [port('ramp')] }),
  knobs: () => [knob(0, 0, { name: 'tempo', min: 20, max: 300, def: 120, step: 1, unit: 'BPM' })],
  init: () => ({ ph: 0 }),
  process(c, n) {
    const st = c.state, E = c.E[0], N = c.N[0];
    for (let i = 0; i < n; i++) {
      const bpm = clamp(c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i], 1, 1000);
      const f = bpm / 60 / c.sr;
      let p = st.ph + f;
      if (p > 1) p -= 1;
      st.ph = p; E[i] = p;
    }
  },
  bypass(c, n) {
    c.state.ph = 0; c.E[0].fill(0, 0, n);
    c.S[0].set(c.Nr[0].subarray(0, n));
  },
};
