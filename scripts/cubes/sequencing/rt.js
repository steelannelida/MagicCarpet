import { port, knob, fill, fmt, svg } from '../lib.js';

// Time step: while its step plays (any N > 0) it sends real time since the run started (times speed) to E; otherwise E = W.
export default {
  type: 'sequencing/rt', name: 'Time step', category: 'sequencing',
  synonyms: ['time', 'real time', 'sample', 'seconds', 'step', 'playback'],
  symbol: svg('<circle cx="12" cy="13" r="7"/><path d="M12 13V9M12 13l3 2M10 3h4"/>'),
  help: 'While a step ramp arrives on N, sends real time (seconds since the run started, times speed) on E, e.g. to play a sample; otherwise passes W to E. Stretch it over several steps for a longer run.',
  size: { w: 1, h: 1 }, resize: { w: [1, 16], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('time')], N: fill(c.w, 'ramp'), E: [port('time')] }),
  knobs: () => [knob(0, 0, { name: 'speed', min: 0.0625, max: 16, def: 1, step: 0.01, scale: 'log', fmt: fmt.x })],
  init: () => ({ active: false, t: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], w = c.w;
    for (let i = 0; i < n; i++) {
      let any = false;
      for (let j = 0; j < w; j++) if (c.N[j][i] > 0) { any = true; break; }
      if (!any) { st.active = false; E[i] = W[i]; continue; }
      if (!st.active) { st.active = true; st.t = 0; }
      st.t += (c.k0[0] + (c.k[0] - c.k0[0]) * (i / n)) / c.sr;
      E[i] = st.t;
    }
  },
};
