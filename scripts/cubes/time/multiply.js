import { port, knob, wrap01, fmt, svgText } from '../lib.js';

export default {
  type: 'time/multiply', name: 'Ramp ×K', category: 'time',
  synonyms: ['multiply', 'faster', 'clock multiplier', 'subdivide', 'times'],
  symbol: svgText('×K', 11),
  help: 'Turns each ramp on W into K faster ramps on E (a clock multiplier). A ramp of 0 stays 0.',
  ports: () => ({ W: [port('ramp')], E: [port('ramp')] }),
  knobs: () => [knob(0, 0, { name: 'K', min: 1, max: 32, def: 2, step: 1, scale: 'int', fmt: fmt.int })],
  process(c, n) {
    const W = c.W[0], E = c.E[0], K = Math.round(c.k[0]);
    for (let i = 0; i < n; i++) { const x = W[i]; E[i] = x > 0 ? wrap01(x * K) : 0; }
  },
};
