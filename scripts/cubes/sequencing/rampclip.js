import { port, fill, svg } from '../lib.js';
import { pos, interp, itemAt, sortItems, sliceItems, simplify, overdubItems, record, armKnob, armButton } from './cliplib.js';

// Ramp clip: an encoded rhythm. Segments {t, d, pts} (columns); while a segment plays its curve pts [[x, y]] (x in 0..1
// across the segment) gives E. The default curve rises 0 -> 1; the ends can be dragged anywhere and bend points added.
const ARM = 0, LINE = [[0, 0], [1, 1]];
const segsOf = c => (c.params && c.params.segs) || [];
const SEG = (t, d) => ({ t, d, pts: LINE });
const even = (k, w = 1) => Array.from({ length: k }, (_, i) => SEG(i * w / k, w / k));

export default {
  type: 'sequencing/rampclip', name: 'Ramp clip', category: 'sequencing',
  synonyms: ['rhythm', 'ramp', 'step', 'subdivide', 'swing', 'groove', 'retrigger', 'record'],
  symbol: c => {                                   // one tooth per segment (up to 4), a box for a longer clip
    const k = Math.max(1, Math.min(4, segsOf(c || {}).length)), w = 18 / k;
    const d = Array.from({ length: k }, (_, i) => `M${3 + i * w} 19L${3 + (i + 1) * w} 6v13`).join('');
    return svg((c && c.w > 1 ? '<rect x="2" y="3" width="20" height="18" rx="2" stroke-width="1"/>' : '') + `<path d="${d}"/>`);
  },
  help: 'A rhythm of ramps under a sequencer: while the step ramps arrive on N, each segment sends its ramp (0 → 1 by default; drag its ends or add bend points in the bottom panel) to E; '
    + 'between segments E = 0; when its steps do not play, E = W. Put note or envelope cubes under its output to play them in that rhythm. ● arms recording of W.',
  size: { w: 1, h: 1 }, resize: { w: [1, 64], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('ramp', { name: 'from clips on the left' })], N: fill(c.w, port('ramp', { name: 'step' })), E: [port('ramp', { name: 'clip out' })] }),
  knobs: () => [armKnob()],
  params: [
    { key: 'segs', name: 'segments', type: 'data', def: even(1) },
    { key: 'takes', name: 'takes', type: 'data', def: [] },
    { key: 'overdub', name: 'overdub (record into gaps only)', type: 'bool', def: false },
  ],
  variants: [1, 2, 3, 4].map(k => ({ name: k === 1 ? 'Ramp step' : `Ramp ×${k}`, params: { segs: even(k) }, synonyms: k > 1 ? ['subdivide', 'ratchet'] : [] }))
    .concat([{ name: 'Ramp clip', size: { w: 4 }, params: { segs: even(4, 4) }, synonyms: ['rhythm'] }]),
  buttons: c => [armButton(c, ARM)],
  content: ['segs'],
  shift: (c, dt) => ({ segs: segsOf(c).map(n => ({ ...n, t: +(n.t + dt).toFixed(6) })).filter(n => n.t >= 0 && n.t < c.w) }),
  cut: (p, a, b) => ({ segs: sliceItems(p.segs || [], a, b) }),
  join: parts => ({ segs: parts.flatMap(([p, x]) => (p.segs || []).map(n => ({ ...n, t: n.t + x }))) }),
  fit: c => { c.params.segs = sliceItems(c.params.segs || [], 0, c.w); },
  // A pass -> one segment per run of W (split where it drops or is 0), its curve simplified.
  take(c, pts) {
    const step = pts.length > 1 ? (pts[pts.length - 1][0] - pts[0][0]) / (pts.length - 1) : 1 / 64, segs = [];
    let run = [];
    const close = () => {
      if (run.length > 1) {
        const t = run[0][0] - step, d = run[run.length - 1][0] - t;
        segs.push({ t: +Math.max(0, t).toFixed(4), d: +d.toFixed(4), pts: simplify([[0, 0], ...run.map(([x, v]) => [(x - t) / d, v])], 0.01) });
      }
      run = [];
    };
    for (const r of pts) {
      if (r[1] <= 0 || (run.length && r[1] < run[run.length - 1][1] - 0.05)) close();
      if (r[1] > 0) run.push(r);
    }
    close();
    return c.params.overdub ? { segs: overdubItems(c.params.segs || [], segs) } : { segs };
  },
  init: c => ({ segs: sortItems(segsOf(c)) }),
  process(c, n) {
    const W = c.W[0], E = c.E[0], segs = c.state.segs;
    if (record(c, n, ARM, (c, i) => W[i])) return;
    for (let i = 0; i < n; i++) {
      const p = pos(c, i);
      if (p < 0) { E[i] = W[i]; continue; }
      const s = itemAt(segs, p);
      if (!s) { E[i] = 0; continue; }
      const y = interp(s.pts || LINE, (p - s.t) / s.d);
      E[i] = y > 0 ? y : 1e-9;                                // a ramp is never 0 while it runs
    }
  },
  draw(g, c, ui) {
    const r0 = ui.cell(0, 0), s = r0.s, top = r0.y + s * 0.26, h = s * 0.58, yOf = v => top + h - v * h;
    let at = null;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { at = j + l.last; break; } }
    for (const sg of segsOf(c)) {
      const on = at !== null && at > sg.t && at <= sg.t + sg.d, x0 = r0.x + sg.t * s, w = Math.min(sg.d, c.w - sg.t) * s;
      g.strokeStyle = ui.hsl(ui.hue, 85, on ? 78 : 60, ui.dim); g.lineWidth = 1.6; g.beginPath();
      const pts = sg.pts || LINE;
      g.moveTo(x0, yOf(0));
      for (const [x, y] of pts) g.lineTo(x0 + x * w, yOf(Math.max(-0.1, Math.min(1.2, y))));
      g.lineTo(x0 + w, yOf(0));
      g.stroke();
    }
    if (at !== null) { const x = r0.x + at * s; g.strokeStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + h); g.stroke(); }
    if (c.knobs[ARM] >= 0.5) { g.fillStyle = ui.hsl(0, 85, 60); g.beginPath(); g.arc(r0.x + s * 0.11, r0.y + s * 0.89, s * 0.06, 0, 7); g.fill(); }
  },
};
