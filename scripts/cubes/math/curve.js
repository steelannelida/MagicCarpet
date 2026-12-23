import { same, svg, finite } from '../lib.js';
import { mapCurve } from './util.js';

// Curve: maps W through points [[x, y, bend?]] edited in the bottom panel. Straight lines between points, or bent:
// a point's bend (−1..1) shapes the segment to the next point (positive starts slow, negative starts fast).
const LINE = [[0, 0], [1, 1]];

export default {
  type: 'math/curve', name: 'Curve', category: 'math',
  synonyms: ['piecewise', 'breakpoints', 'map', 'transfer', 'lookup', 'remap', 'table', 'shaper', 'easing', 'ease', 'graph'],
  symbol: svg('<path d="M4 20C12 20 12 4 20 4"/>'),
  help: 'Maps W through a curve you draw in the bottom panel (input across, output up): click to add points, drag them, Alt+drag a segment up or down to bend it. Below the first point and above the last, E holds that end value. The default is the identity.',
  ports: () => ({ W: ['any'], E: [same('W0')] }),
  params: [{ key: 'pts', name: 'curve', type: 'data', def: LINE }],
  variants: [
    { name: 'Curve', params: { pts: LINE } },
    { name: 'Ease in', params: { pts: [[0, 0, 0.5], [1, 1]] } },
    { name: 'Ease out', params: { pts: [[0, 0, -0.5], [1, 1]] } },
    { name: 'Steps', params: { pts: [[0, 0], [0.33, 0], [0.34, 0.5], [0.66, 0.5], [0.67, 1], [1, 1]] }, synonyms: ['quantize', 'stairs'] },
  ],
  process(c, n) {
    const W = c.W[0], E = c.E[0], pts = (c.params.pts || []).length ? c.params.pts : LINE;
    for (let i = 0; i < n; i++) E[i] = finite(mapCurve(pts, W[i]));
  },
  draw(g, c, ui) {
    const r = ui.cell(0, 0), s = r.s, pts = (c.params.pts || []).length ? c.params.pts : LINE;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const X = x => r.x + s * 0.18 + (x - x0) / (x1 - x0 || 1) * s * 0.64, Y = y => r.y + s * 0.82 - (y - y0) / (y1 - y0 || 1) * s * 0.56;
    g.strokeStyle = ui.hsl(ui.hue, 80, c.on ? 65 : 40, ui.dim); g.lineWidth = 1.6; g.beginPath();
    for (let k = 0; k <= 40; k++) { const x = x0 + (x1 - x0) * k / 40, px = X(x), py = Y(mapCurve(pts, x)); if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  },
};
