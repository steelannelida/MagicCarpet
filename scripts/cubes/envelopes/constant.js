import { port, knob, fill, svg } from '../lib.js';

// Constant stage: while its phase or step plays (any N > 0) it sends a fixed value to E; otherwise E = W.
export default {
  type: 'envelopes/constant', name: 'Constant stage', category: 'envelopes',
  synonyms: ['value', 'level', 'hold', 'step', 'control', 'constant', 'envelope level', 'constant step', 'jump'],
  symbol: svg('<path d="M3 15h7V8h11"/>'),
  help: 'While a step ramp (from a sequencer or an envelope timer column) arrives on N, sends the value to E; otherwise passes W to E, so a row of steps carries whichever value is playing. '
    + 'N always passes to S. Use it as a level jump/hold under a timer column, or for a value per sequencer step.',
  size: { w: 1, h: 1 }, resize: { w: [1, 16], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('level', { name: 'level before' })], N: fill(c.w, port('ramp', { name: 'phase or step' })), E: [port('level', { name: 'level' })] }),
  knobs: () => [knob(0, 0, { name: 'value', min: -1, max: 1, def: 0.5, step: 0.01, ui: 'number', soft: true })],
  process(c, n) {
    const W = c.W[0], E = c.E[0], w = c.w, k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      let on = false;
      for (let j = 0; j < w; j++) if (c.N[j][i] > 0) { on = true; break; }
      E[i] = on ? k0 + (k1 - k0) * (i / n) : W[i];
    }
  },
};
