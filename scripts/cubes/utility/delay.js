import { same, off, knob, fmt, clamp, svg } from '../lib.js';

export default {
  type: 'utility/delay', name: 'Delay', category: 'utility',
  synonyms: ['echo', 'delay line', 'tap', 'time shift', 'wait'],
  symbol: svg('<path d="M3 15c2 0 2-8 4-8s2 8 4 8" /><path d="M13 15c2 0 2-8 4-8s2 8 4 8" opacity=".5"/>'),
  help: 'Delays W by the time knob (plus N in seconds), up to 4 s, without feedback. Chain it for echo taps.',
  ports: () => ({ W: ['any'], N: [off('control')], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'time', min: 0.001, max: 4, def: 0.25, scale: 'log', unit: 's', fmt: fmt.s })],
  init: c => ({ buf: new Float64Array(Math.ceil(4.5 * c.sr) + 2), pos: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], buf = st.buf, L = buf.length;
    for (let i = 0; i < n; i++) {
      buf[st.pos] = W[i];
      const d = clamp((c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i]) * c.sr, 0, L - 2);
      let r = st.pos - d; if (r < 0) r += L;
      const i0 = Math.floor(r), f = r - i0, a = buf[i0], b = buf[i0 + 1 >= L ? 0 : i0 + 1];
      E[i] = a + (b - a) * f;
      st.pos = st.pos + 1 >= L ? 0 : st.pos + 1;
    }
  },
};
