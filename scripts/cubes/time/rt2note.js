import { port, knob, mtof, wrap01, fmt, svg } from '../lib.js';

export default {
  type: 'time/rt2note', name: 'Time → note', category: 'time',
  synonyms: ['real time to note', 'seconds to note', 'phase'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20h18"/><ellipse cx="16" cy="17" rx="2.6" ry="1.9" fill="currentColor"/><path d="M18.5 17V11"/>'),
  help: 'Turns time on W into a note on E (the inverse of Note → time): at real speed the note is the root; with key tracking 1, time running twice as fast gives an octave up (0: always the root). While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('time')], E: [port('note')] }),
  params: [{ key: 'track', name: 'key tracking', type: 'number', def: 1, min: 0, max: 2, step: 0.01 }],
  knobs: () => [knob(0, 0, { name: 'root', min: 0, max: 127, def: 60, step: 1, unit: 'note', fmt: fmt.note })],
  init: () => ({ prev: 0, phase: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], tr = c.params.track;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) {
        const f = mtof(c.k0[0] + (c.k[0] - c.k0[0]) * (i / n));
        if (st.prev <= 0) st.phase = 0;
        // speed of W relative to real time; from off, W's first value is its first step
        const dt = st.prev > 0 ? x - st.prev : x, s = dt * c.sr;
        const k = tr === 1 ? s : tr === 0 ? 1 : Math.sign(s) * Math.pow(Math.abs(s), 1 / tr);
        st.phase = wrap01(st.phase + f * k / c.sr);
        E[i] = st.phase;
      } else E[i] = 0;
      st.prev = x;
    }
  },
};
