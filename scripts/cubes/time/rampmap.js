import { port, svg } from '../lib.js';
import { interp } from '../sequencing/cliplib.js';

// Ramp curve: reshapes a ramp through breakpoints [[x, y]] (x and y in ramp units), edited in the bottom panel.
const LINE = [[0, 0], [1, 1]];

export default {
  type: 'time/rampmap', name: 'Ramp curve', category: 'time',
  synonyms: ['curve', 'ease', 'shape ramp', 'nonlinear', 'warp', 'swing', 'translator', 'bend time'],
  symbol: svg('<path d="M3 20C12 20 14 4 21 4"/><path d="M3 20h18"/>'),
  help: 'Reshapes the ramp on W through a curve (edit its points in the bottom panel): ease in or out, swing, go back and forth. While W is 0 (off), E is 0.',
  ports: () => ({ W: [port('ramp')], E: [port('ramp')] }),
  params: [{ key: 'pts', name: 'curve', type: 'data', def: LINE }],
  variants: [
    { name: 'Ramp curve', params: { pts: LINE } },
    { name: 'Ease in', params: { pts: [[0, 0], [0.5, 0.2], [1, 1]] }, synonyms: ['slow start'] },
    { name: 'Ease out', params: { pts: [[0, 0], [0.5, 0.8], [1, 1]] }, synonyms: ['slow end'] },
    { name: 'Swing', params: { pts: [[0, 0], [0.667, 0.5], [1, 1]] }, synonyms: ['shuffle', 'groove'] },
  ],
  process(c, n) {
    const W = c.W[0], E = c.E[0], pts = c.params.pts || LINE;
    for (let i = 0; i < n; i++) { const x = W[i]; E[i] = x > 0 ? Math.max(1e-9, interp(pts, x)) : 0; }
  },
};
