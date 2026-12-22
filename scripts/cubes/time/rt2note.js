import { port, knob, mtof, wrap01, fmt, svg } from '../lib.js';

export default {
  type: 'time/rt2note', name: 'Time → note', category: 'time',
  synonyms: ['real time to note', 'seconds to note', 'phase'],
  symbol: svg('<path d="M3 20L21 4"/><path d="M3 20h18"/><ellipse cx="16" cy="17" rx="2.6" ry="1.9" fill="currentColor"/><path d="M18.5 17V11"/>'),
  help: 'Turns real time on W into a note on E at the root note\'s frequency (a phase wrapped to (0,1]). While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('time')], E: [port('note')] }),
  knobs: () => [knob(0, 0, { name: 'root', min: 0, max: 127, def: 60, step: 1, unit: 'note', fmt: fmt.note })],
  process(c, n) {
    const W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      E[i] = x > 0 ? wrap01(x * mtof(c.k0[0] + (c.k[0] - c.k0[0]) * (i / n))) : 0;
    }
  },
};
