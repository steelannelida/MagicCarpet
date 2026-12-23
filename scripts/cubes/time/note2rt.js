import { port, knob, mtof, phaseInc, fmt, svg } from '../lib.js';

export default {
  type: 'time/note2rt', name: 'Note → time', category: 'time',
  synonyms: ['note to real time', 'sample playback', 'pitched time', 'playback speed'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20h18"/><ellipse cx="7" cy="9" rx="2.6" ry="1.9" fill="currentColor"/><path d="M9.5 9V3"/>'),
  help: 'Turns a note on W into running time on E that goes faster for higher notes: real speed at the root note; with key tracking 1, double speed an octave up (0: always real speed). Use it to play a sample at the pitch of a note.',
  ports: () => ({ W: [port('note')], E: [port('time')] }),
  params: [{ key: 'track', name: 'key tracking', type: 'number', def: 1, min: 0, max: 2, step: 0.01 }],
  knobs: () => [knob(0, 0, { name: 'root', min: 0, max: 127, def: 60, step: 1, unit: 'note', fmt: fmt.note })],
  init: () => ({ prev: 0, t: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], tr = c.params.track;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) {
        if (st.prev <= 0) st.t = 0;
        const root = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n);
        const ratio = phaseInc(st.prev, x) * c.sr / mtof(root);   // f / f_root, with f = increment * sr
        st.t += (tr === 1 ? ratio : Math.pow(ratio, tr)) / c.sr;
        E[i] = st.t;
      } else { st.t = 0; E[i] = 0; }
      st.prev = x;
    }
  },
};
