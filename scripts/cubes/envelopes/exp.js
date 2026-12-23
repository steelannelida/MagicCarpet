import { port, knob, isTrigger, finite, svg } from '../lib.js';

// Exponential stage: like the linear stage, but the glide is geometric (constant ratio per second).
export default {
  type: 'envelopes/exp', name: 'Exponential stage', category: 'envelopes',
  synonyms: ['attack', 'decay', 'release', 'exponential', 'curve', 'envelope', 'geometric'],
  symbol: svg('<path d="M3 19c9 0 13-2 14-13h4"/><path d="M3 21h18" stroke-width="1" opacity=".5"/>'),
  help: 'Passes W to E. While the phase ramp on N runs, E moves geometrically from the level W had when the phase started to the target (a natural-sounding decay). '
    + 'Zero ends are treated as ±0.0001; a start and target of opposite sign glide linearly.',
  ports: () => ({ W: [port('level', { name: 'level before' })], N: [port('ramp', { name: 'phase' })], E: [port('level', { name: 'level' })] }),
  knobs: () => [knob(0, 0, { name: 'target', min: -1, max: 1, def: 1, step: 0.01, ui: 'number', soft: true })],
  init: () => ({ prevN: 0, lastW: 0, start: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const x = N[i];
      if (isTrigger(st.prevN, x)) st.start = st.lastW;
      if (x > 0) {
        const t = x < 1 ? x : 1, tg = k0 + (k1 - k0) * (i / n);
        let a = st.start, b = tg;
        if (a === 0) a = 0.0001 * (b !== 0 ? Math.sign(b) : 1);
        if (b === 0) b = 0.0001 * Math.sign(a);
        E[i] = finite(a * b > 0 ? a * Math.pow(b / a, t) : st.start + (tg - st.start) * t);
      } else E[i] = W[i];
      st.prevN = x; st.lastW = W[i];
    }
  },
};
