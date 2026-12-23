import { knob, phaseInc, wrap01, fmt, svg } from '../lib.js';

const EXTEND = c => c.params.mode === 'extend';

// Own phase at the last pitch heard on W, so the note can sound on after W stops.
export default {
  type: 'notes/length', name: 'Note length', category: 'notes',
  synonyms: ['duration', 'hold', 'release', 'tail', 'sustain', 'gate time', 'extend'],
  symbol: svg('<ellipse cx="6" cy="16" rx="2.6" ry="1.9" fill="currentColor"/><path d="M8.5 16V6"/><path d="M12 12h9M18 9l3 3-3 3"/>'),
  help: 'Sets how long notes last. Fixed: every note on W lasts exactly the given time, however long W holds it. Extend: notes last as long as on W plus the given time after W stops.',
  ports: () => ({ W: ['note'], E: ['note'] }),
  params: [{ key: 'mode', name: 'mode', type: 'enum', def: 'fixed', options: [{ value: 'fixed', label: 'fixed' }, { value: 'extend', label: 'extend' }] }],
  knobs: () => [knob(0, 0, { name: 'length', min: 0.01, max: 10, def: 0.25, step: 0.01, scale: 'log', unit: 's', fmt: fmt.s })],
  variants: [
    { name: 'Note length', params: { mode: 'fixed' } },
    { name: 'Note tail', params: { mode: 'extend' }, synonyms: ['release', 'extend'] },
  ],
  init: () => ({ prev: 0, inc: 0, phase: 0, t: 0, on: false }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], dt = 1 / c.sr, ext = EXTEND(c);
    for (let i = 0; i < n; i++) {
      const x = W[i], len = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n);
      if (x > 0) {
        st.inc = phaseInc(st.prev, x);
        if (st.prev <= 0) { st.phase = 0; st.on = true; }
        if (st.prev <= 0 || ext) st.t = 0;   // fixed: time since the start; extend: time since W stopped
      }
      if (st.on && (ext ? x > 0 || st.t < len : st.t < len)) {
        st.phase = wrap01(st.phase + st.inc);
        E[i] = st.phase;
      } else { st.on = false; E[i] = 0; }
      st.t += dt; st.prev = x;
    }
  },
};
