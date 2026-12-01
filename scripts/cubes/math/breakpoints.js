import { same, svg, finite } from '../lib.js';
import { pointKnobs, sortedPoints, mapPoints } from './util.js';

export default {
  type: 'math/breakpoints', name: 'Breakpoints', category: 'math',
  synonyms: ['piecewise', 'map', 'transfer', 'lookup', 'remap', 'curve', 'table', 'shaper'],
  symbol: svg('M4 20L9 15L14 11L20 4'),
  help: 'Maps W through a piecewise-linear curve: row 1 sets the x positions, row 2 the y values of the points. Below the first point and above the last, the output holds that end y. Stretch it for more points; the default is the identity.',
  size: { w: 3, h: 2 }, resize: { w: [2, 16], h: [2, 2] },
  ports: () => ({ W: ['any'], E: [same('W0'), 'control'] }),
  knobs: c => pointKnobs(c.w, false),
  process(c, n) {
    const p = sortedPoints(c.k, c.w, false), W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) E[i] = finite(mapPoints(p, W[i]));
    for (let r = 1; r < c.h; r++) c.E[r].fill(0, 0, n);
  },
};
