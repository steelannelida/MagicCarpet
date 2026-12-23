import { port, off, fill, knob, fmt, svg } from '../lib.js';

// Phase timer: turns real time (seconds since a trigger) into one ramp per phase, plus a sustain ramp that
// approaches 1 (1 − e^−t, t in seconds: it starts at real-time speed) and a release time.
export default {
  type: 'envelopes/timer', name: 'Phase timer', category: 'envelopes',
  synonyms: ['envelope', 'adsr', 'stages', 'phases', 'timer', 'sequence', 'release'],
  symbol: svg('<path d="M3 19V7M3 19h18M3 19l6-12v12l5-6v6"/><path d="M17 8.5h4M19 6.5v4" stroke-width="1.2"/>'),
  help: 'Splits real time (W, seconds since a trigger) into consecutive phases: each phase outputs a ramp on its S while it runs, the last column is the open-ended sustain, a ramp rising towards 1 (63% after 1 s, 95% after 3 s), so a stage under it approaches its target. '
    + 'E0 counts the seconds since W went off (release) - feed it into a second timer for release phases. Put stage cubes under each phase.',
  size: { w: 3, h: 1 }, resize: { w: [2, 16], h: [1, 1] },
  ports: c => ({ W: [port('time', { name: 'time since trigger' })], N: fill(c.w, j => (j < c.w - 1 ? off('level', { name: '+ length' }) : null)), E: [port('time', { name: 'release time' })], S: fill(c.w, j => (j < c.w - 1 ? port('ramp', { name: 'phase' }) : port('ramp', { name: 'sustain' }))) }),
  knobs: c => fill(c.w - 1, j => knob(j, 0, { name: 'length', min: 0.001, max: 30, def: 0.1, scale: 'log', unit: 's', fmt: fmt.s })),
  init: () => ({ prev: 0, rel: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], w = c.w, K = w - 1;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) {
        let cum = 0, hit = -1;
        for (let j = 0; j < K; j++) {
          const l = Math.max(0, c.k0[j] + (c.k[j] - c.k0[j]) * (i / n) + c.N[j][i]);
          if (hit < 0 && l > 0 && x > cum && x <= cum + l) { c.S[j][i] = (x - cum) / l; hit = j; } else c.S[j][i] = 0;
          cum += l;
        }
        c.S[K][i] = x > cum ? -Math.expm1(cum - x) : 0;
        st.rel = 0;
      } else {
        for (let j = 0; j < w; j++) c.S[j][i] = 0;
        if (st.prev > 0) st.rel = 1; else if (st.rel > 0) st.rel++;
      }
      E[i] = st.rel / c.sr;
      st.prev = x;
    }
  },
  bypass(c, n) {
    for (let j = 0; j < c.w; j++) c.S[j].fill(0, 0, n);
    c.E[0].fill(0, 0, n);
  },
};
