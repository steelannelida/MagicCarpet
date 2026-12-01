import { fill, svg, same } from '../lib.js';
import { thresholdKnobs, pick } from './mux.js';

export default {
  type: 'routing/demux', name: 'Demultiplexer', category: 'routing',
  synonyms: ['demux', 'route', 'switch', 'distribute', 'selector'],
  symbol: svg('<path d="M3 12h7l4-7h7M10 12h11M10 12l4 7h7"/>'),
  help: 'Sends W to one of the E outputs; the control on N is compared to the thresholds to choose which. The other outputs are 0.',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [2, 16] },
  ports: c => ({ W: ['any'], N: ['control'], E: fill(c.h, same('W0')) }),
  knobs: thresholdKnobs,
  process(c, n) {
    const W = c.W[0], N = c.N[0];
    for (let k = 0; k < c.h; k++) c.E[k].fill(0, 0, n);
    for (let i = 0; i < n; i++) c.E[pick(c, N[i])][i] = W[i];
  },
  bypass(c, n) { for (let k = 0; k < c.h; k++) c.E[k].fill(0, 0, n); },
};
