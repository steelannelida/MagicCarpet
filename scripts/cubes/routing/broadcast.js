import { fill, svg, same } from '../lib.js';

export default {
  type: 'routing/broadcast', name: 'Broadcast', category: 'routing',
  synonyms: ['split', 'copy', 'fan out', 'duplicate', 'splitter'],
  symbol: svg('<path d="M3 12h7M10 12l5-7h6M10 12h11M10 12l5 7h6"/>'),
  help: 'Copies W to every E output. Stretch it taller for more copies.',
  toggle: 'off = like an empty cell (W → E, N → S)',
  size: { w: 1, h: 2 }, resize: { w: [1, 1], h: [1, 16] },
  ports: c => ({ W: ['any'], E: fill(c.h, same('W0')) }),
  process(c, n) { for (let k = 0; k < c.h; k++) c.E[k].set(c.W[0].subarray(0, n)); },
};
