import { knob, fmt, phaseInc, ftom, mtof, wrap01, svg } from '../lib.js';

export default {
  type: 'notes/glide', name: 'Portamento', category: 'notes',
  synonyms: ['glide', 'slide', 'slew', 'legato', 'note slope'],
  symbol: svg('<path d="M3 17h5c6 0 5-10 13-10"/><circle cx="4" cy="17" r="1.4" fill="currentColor"/><circle cx="20" cy="7" r="1.4" fill="currentColor"/>'),
  help: 'Slides between notes: when the note on W changes pitch, E glides to it at the given semitones per second. A fresh note (after silence) starts at its pitch at once.',
  ports: () => ({ W: ['note'], E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'rate', min: 1, max: 2000, def: 48, scale: 'log', unit: 'st/s', fmt: fmt.num })],
  init: () => ({ prev: 0, pitch: 0, phase: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x <= 0) { E[i] = 0; st.prev = 0; continue; }
      const inc = phaseInc(st.prev, x), target = inc > 0 ? ftom(inc * c.sr) : st.pitch;
      if (st.prev <= 0) { st.pitch = target; st.phase = 0; }
      else {
        const m = (c.k0[0] + (c.k[0] - c.k0[0]) * (i / n)) / c.sr, d = target - st.pitch;
        st.pitch = d > m ? st.pitch + m : d < -m ? st.pitch - m : target;
      }
      st.phase = wrap01(st.phase + mtof(st.pitch) / c.sr);
      E[i] = st.phase; st.prev = x;
    }
  },
};
