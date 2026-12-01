import { same, svg, finite } from '../lib.js';
import { pointKnobs, sortedPoints, mapPoints } from './util.js';

export default {
  type: 'math/curve', name: 'Curve', category: 'math',
  synonyms: ['piecewise', 'map', 'transfer', 'lookup', 'remap', 'breakpoints', 'easing', 'ease', 'envelope'],
  symbol: svg('M4 20C12 20 12 4 20 4'),
  help: 'Like Breakpoints with a third row that bends each segment: positive values start slow and end fast, negative values start fast and end slow. Row 1 is x, row 2 is y; the default is the identity.',
  size: { w: 3, h: 3 }, resize: { w: [2, 16], h: [3, 3] },
  ports: () => ({ W: ['any'], E: [same('W0'), 'control', 'control'] }),
  knobs: c => pointKnobs(c.w, true),
  process(c, n) {
    const p = sortedPoints(c.k, c.w, true), W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) E[i] = finite(mapPoints(p, W[i]));
    for (let r = 1; r < c.h; r++) c.E[r].fill(0, 0, n);
  },
};
