import { port, knob, isTrigger, svg } from '../lib.js';

// Linear stage: passes W; while its phase ramp N runs, glides linearly from the level it started at to the target.
export default {
  type: 'envelopes/linear', name: 'Linear stage', category: 'envelopes',
  synonyms: ['attack', 'decay', 'release', 'ramp', 'slope', 'envelope', 'line'],
  symbol: svg('<path d="M3 19h4l10-13h4"/><path d="M3 21h18" stroke-width="1" opacity=".5"/>'),
  help: 'Passes W to E. While the phase ramp on N runs, E moves in a straight line from the level W had when the phase started to the target. '
    + 'Put a row of these under a phase timer to build attack / decay / sustain, or under a second timer for release.',
  ports: () => ({ W: [port('level', { name: 'level before' })], N: [port('ramp', { name: 'phase' })], E: [port('level', { name: 'level' })] }),
  knobs: () => [knob(0, 0, { name: 'target', min: -1, max: 1, def: 1, step: 0.01, ui: 'number', soft: true })],
  init: () => ({ prevN: 0, lastW: 0, start: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const x = N[i];
      if (isTrigger(st.prevN, x)) st.start = st.lastW;
      if (x > 0) { const t = x < 1 ? x : 1, tg = k0 + (k1 - k0) * (i / n); E[i] = st.start + (tg - st.start) * t; }
      else E[i] = W[i];
      st.prevN = x; st.lastW = W[i];
    }
  },
};
