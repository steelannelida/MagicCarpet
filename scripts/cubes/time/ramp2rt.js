import { port, knob, fmt, inRange, rangeParam, svg } from '../lib.js';

export default {
  type: 'time/ramp2rt', name: 'Ramp → time', category: 'time',
  synonyms: ['ramp to real time', 'ramp to seconds', 'scale'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20h18"/><path d="M15 20v-3"/>'),
  help: 'Turns a ramp on W into time on E: a ramp value of 1 is the given length in seconds. Values outside 0..1 continue, clamp, wrap or fold. While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('ramp')], E: [port('time')] }),
  params: [rangeParam('continue')],
  knobs: () => [knob(0, 0, { name: 'length', min: 0.01, max: 60, def: 1, step: 0.01, scale: 'log', unit: 's', fmt: fmt.s })],
  process(c, n) {
    const W = c.W[0], E = c.E[0], mode = c.params.range;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      E[i] = x !== 0 ? inRange(x, mode) * (c.k0[0] + (c.k[0] - c.k0[0]) * (i / n)) : 0;
    }
  },
};
