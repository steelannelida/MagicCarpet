import { port, fill, svg } from '../lib.js';
import { pos, interp, slicePoints, simplify, record, armKnob, armButton } from './cliplib.js';

// Level clip: an automation curve through breakpoints [[t, value]] (t in columns), straight lines between them.
const ARM = 0;
const ptsOf = c => (c.params && c.params.points) || [];

export default {
  type: 'sequencing/levelclip', name: 'Level clip', category: 'sequencing',
  synonyms: ['automation', 'curve', 'envelope', 'level', 'control', 'value', 'lfo', 'breakpoints', 'record'],
  symbol: c => svg(c && c.w === 1 ? '<path d="M3 15h7V8h11"/>' : '<path d="M3 17l5-8 5 5 8-9"/><circle cx="8" cy="9" r="1.6" fill="currentColor"/><circle cx="13" cy="14" r="1.6" fill="currentColor"/>'),
  help: 'An automation curve under a sequencer: while the step ramps arrive on N it sends the curve\'s value at the playing position to E (straight lines between the points, no limits on the value); otherwise E = W. '
    + 'Edit the points in the bottom panel. ● arms recording of W.',
  size: { w: 4, h: 1 }, resize: { w: [1, 64], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('level', { name: 'from clips on the left' })], N: fill(c.w, port('ramp', { name: 'step' })), E: [port('level', { name: 'clip out' })] }),
  knobs: () => [armKnob()],
  params: [
    { key: 'points', name: 'points', type: 'data', def: [[0, 0], [1, 1]] },
    { key: 'takes', name: 'takes', type: 'data', def: [] },
  ],
  variants: [
    { name: 'Level clip', params: { points: [[0, 0], [1, 1]] } },
    { name: 'Level step', size: { w: 1 }, params: { points: [[0, 0.5]] }, synonyms: ['constant', 'value per step'] },
  ],
  buttons: c => [armButton(c, ARM)],
  content: ['points'],
  shift: (c, dt) => ({ points: ptsOf(c).map(([t, v]) => [+(t + dt).toFixed(6), v]) }),
  cut: (p, a, b) => ({ points: slicePoints(p.points || [], a, b) }),
  join: parts => ({ points: parts.flatMap(([p, x]) => (p.points || []).map(([t, v]) => [t + x, v])) }),
  fit: c => { const p = c.params.points || [], kept = p.filter(([t]) => t <= c.w); if (p.some(([t]) => t > c.w)) kept.push([c.w, interp(p, c.w)]); c.params.points = kept; },
  take(c, pts) {
    const vs = pts.map(r => r[1]), range = Math.max(...vs) - Math.min(...vs);
    return { points: simplify(pts.map(([x, v]) => [x, v]), Math.max(1e-4, range * 0.005)) };
  },
  init: c => ({ points: ptsOf(c).slice().sort((a, b) => a[0] - b[0]) }),
  process(c, n) {
    const W = c.W[0], E = c.E[0], pts = c.state.points;
    if (record(c, n, ARM, (c, i) => W[i])) return;
    for (let i = 0; i < n; i++) { const p = pos(c, i); E[i] = p < 0 ? W[i] : interp(pts, p); }
  },
  draw(g, c, ui) {
    const r0 = ui.cell(0, 0), s = r0.s, pts = ptsOf(c), top = r0.y + s * 0.26, h = s * 0.58;
    if (!pts.length) return;
    const vs = pts.map(p => p[1]), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs), yOf = v => top + h - (v - lo) / (hi - lo || 1) * h;
    let at = null;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { at = j + l.last; break; } }
    g.strokeStyle = ui.hsl(ui.hue, 85, 62, ui.dim); g.lineWidth = 1.6; g.beginPath();
    for (let k = 0; k <= c.w * 8; k++) { const t = k / 8, x = r0.x + t * s, y = yOf(interp(pts, t)); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = ui.hsl(ui.hue, 85, 72, ui.dim);
    for (const [t, v] of pts) if (t <= c.w) { g.beginPath(); g.arc(r0.x + t * s, yOf(v), Math.max(1.5, s * 0.025), 0, 7); g.fill(); }
    if (at !== null) { const x = r0.x + at * s; g.strokeStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + h); g.stroke(); }
    if (c.knobs[ARM] >= 0.5) { g.fillStyle = ui.hsl(0, 85, 60); g.beginPath(); g.arc(r0.x + s * 0.11, r0.y + s * 0.89, s * 0.06, 0, 7); g.fill(); }
  },
};
