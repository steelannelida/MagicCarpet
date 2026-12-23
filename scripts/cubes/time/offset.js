import { port, knob, fmt, svg } from '../lib.js';

export default {
  type: 'time/offset', name: 'Time offset', category: 'time',
  synonyms: ['shift', 'delay', 'start', 'skip', 'seek'],
  symbol: svg('<path d="M3 20L13 4"/><path d="M11 20L21 4" stroke-dasharray="2 2"/>'),
  help: 'Shifts time: E = W + offset (+ N), in seconds. A result at or below 0 is off (0); while W is 0, E is 0.',
  ports: () => ({ W: [port('time')], N: ['level'], E: [port('time')] }),
  knobs: () => [knob(0, 0, { name: 'offset', min: -10, max: 10, def: 0, step: 0.001, ui: 'number', soft: true, unit: 's', fmt: fmt.s })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const t = W[i], k = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i], y = t + k;
      E[i] = t > 0 && y > 0 ? y : 0;
    }
  },
};
