import { port, knob, fmt, inRange, rangeParam, svg } from '../lib.js';

export default {
  type: 'time/rt2ramp', name: 'Time → ramp', category: 'time',
  synonyms: ['real time to ramp', 'seconds to ramp', 'loop', 'period'],
  symbol: svg('<path d="M3 18L12 6v12L21 6"/><path d="M3 21h18"/>'),
  help: 'Turns time on W into a ramp on E: the given length in seconds is 1 on the ramp. Past the length it wraps (a repeating ramp), clamps, folds or continues. While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('time')], E: [port('ramp')] }),
  params: [rangeParam('wrap')],
  knobs: () => [knob(0, 0, { name: 'length', min: 0.01, max: 60, def: 1, step: 0.01, scale: 'log', unit: 's', fmt: fmt.s })],
  process(c, n) {
    const W = c.W[0], E = c.E[0], mode = c.params.range;
    for (let i = 0; i < n; i++) {
      const p = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n), x = W[i];
      E[i] = x > 0 ? inRange(x / p, mode) : 0;
    }
  },
};
