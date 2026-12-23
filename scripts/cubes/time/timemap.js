import { port, svg } from '../lib.js';
import { interp } from '../sequencing/cliplib.js';

// Time curve: maps time through breakpoints [[in, out]] in seconds; past the last point it runs on at the last slope.
const LINE = [[0, 0], [1, 1]];
function map(pts, t) {
  const n = pts.length, [xa, ya] = pts[n - 2], [xb, yb] = pts[n - 1];
  return t > xb && xb > xa ? yb + (t - xb) * (yb - ya) / (xb - xa) : interp(pts, t);
}

export default {
  type: 'time/timemap', name: 'Time curve', category: 'time',
  synonyms: ['curve', 'warp', 'accelerate', 'slow down', 'reverse', 'scrub', 'nonlinear', 'translator'],
  symbol: svg('<path d="M3 20C8 20 10 6 21 4"/><path d="M3 20h18"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'),
  help: 'Bends time: E = the curve at W (seconds in, seconds out; edit its points in the bottom panel). Past the last point it carries on at the last slope. Speed up, slow down or run backwards; 0 or below is off.',
  ports: () => ({ W: [port('time')], E: [port('time')] }),
  params: [{ key: 'pts', name: 'curve', type: 'data', def: LINE }],
  process(c, n) {
    const W = c.W[0], E = c.E[0], pts = (c.params.pts || []).length > 1 ? c.params.pts : LINE;
    for (let i = 0; i < n; i++) { const t = W[i], y = t > 0 ? map(pts, t) : 0; E[i] = y > 0 ? y : 0; }
  },
};
