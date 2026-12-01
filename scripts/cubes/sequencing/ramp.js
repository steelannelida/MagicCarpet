import { port, knob, fill, wrap01, fmt, svg } from '../lib.js';

// Ramp step: while its step plays (any N > 0) it sends K ramps over the whole run to E; otherwise E = W.
export default {
  type: 'sequencing/ramp', name: 'Ramp step', category: 'sequencing',
  synonyms: ['ramp', 'step', 'sweep', 'saw', 'phase'],
  symbol: svg('<path d="M3 19L11 5v14l8-14"/>'),
  help: 'While a step ramp arrives on N, sends K ramps on E that run over the whole stretch of steps; otherwise passes W to E, so a row of steps carries whichever ramp is playing. Stretch it over several steps for a longer ramp.',
  size: { w: 1, h: 1 }, resize: { w: [1, 16], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('ramp')], N: fill(c.w, 'ramp'), E: [port('ramp')] }),
  knobs: () => [knob(0, 0, { name: 'K', min: 1, max: 32, def: 1, step: 1, scale: 'int', fmt: fmt.int })],
  process(c, n) {
    const W = c.W[0], E = c.E[0], w = c.w, K = Math.round(c.k[0]);
    for (let i = 0; i < n; i++) {
      let col = -1, x = 0;
      for (let j = 0; j < w; j++) { const v = c.N[j][i]; if (v > 0) { col = j; x = v; break; } }
      E[i] = col < 0 ? W[i] : wrap01(((col + x) / w) * K);
    }
  },
};
