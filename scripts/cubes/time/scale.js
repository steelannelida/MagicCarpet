import { port, knob, fmt, svg } from '../lib.js';

export default {
  type: 'time/scale', name: 'Time scale', category: 'time',
  synonyms: ['speed', 'stretch', 'faster', 'slower', 'rate', 'varispeed'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20L21 12" stroke-dasharray="2 2"/>'),
  help: 'Speeds time up or slows it down: E = W × factor (+ N). While W is 0, E is 0.',
  ports: () => ({ W: [port('time')], N: ['level'], E: [port('time')] }),
  knobs: () => [knob(0, 0, { name: 'factor', min: 0.0625, max: 16, def: 1, step: 0.001, scale: 'log', soft: true, fmt: fmt.x })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const t = W[i], k = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i], y = t * k;
      E[i] = t > 0 && y > 0 ? y : 0;
    }
  },
};
