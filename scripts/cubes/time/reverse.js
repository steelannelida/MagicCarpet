import { port, knob, fmt, svg } from '../lib.js';

export default {
  type: 'time/reverse', name: 'Time reverse', category: 'time',
  synonyms: ['backwards', 'reverse', 'rewind', 'invert time'],
  symbol: svg('<path d="M3 4L21 20"/><path d="M3 20h18"/>'),
  help: 'Runs time backwards: E = from (+ N) − W, in seconds, until it reaches 0 (then off). While W is 0, E is 0.',
  ports: () => ({ W: [port('time')], N: ['level'], E: [port('time')] }),
  knobs: () => [knob(0, 0, { name: 'from', min: 0.01, max: 60, def: 1, step: 0.01, scale: 'log', soft: true, unit: 's', fmt: fmt.s })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const t = W[i], k = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i], y = k - t;
      E[i] = t > 0 && y > 0 ? y : 0;
    }
  },
};
