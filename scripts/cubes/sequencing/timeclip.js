import { port, fill, svg } from '../lib.js';
import { pos, itemAt, sortItems, sliceItems, overdubItems, record, armKnob, armButton } from './cliplib.js';

// Time clip: segments {t, d, start, speed} (columns). While a segment plays, E runs from `start` seconds at `speed`
// times real time, however long the segment lasts at the current tempo (sample playback, scrubbing, reversing).
const ARM = 0;
const segsOf = c => (c.params && c.params.segs) || [];
const SEG = (t, d, start = 0, speed = 1) => ({ t, d, start, speed });

export default {
  type: 'sequencing/timeclip', name: 'Time clip', category: 'sequencing',
  synonyms: ['time', 'sample', 'playback', 'scrub', 'slice', 'reverse', 'real time step', 'record'],
  symbol: c => svg('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 3"/>' + (c && c.w > 1 ? '<rect x="2" y="2" width="20" height="20" rx="2" stroke-width="1"/>' : '')),
  help: 'Time under a sequencer: while the step ramps arrive on N, each segment sends time on E, starting at its start (seconds) and running at its speed (1 = real time, negative = backwards; 0 or below is off). '
    + 'Between segments E = 0; when its steps do not play, E = W. Edit segments in the bottom panel. ● arms recording of W.',
  size: { w: 1, h: 1 }, resize: { w: [1, 64], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('time', { name: 'from clips on the left' })], N: fill(c.w, port('ramp', { name: 'step' })), E: [port('time', { name: 'clip out' })] }),
  knobs: () => [armKnob()],
  params: [
    { key: 'segs', name: 'segments', type: 'data', def: [SEG(0, 1)] },
    { key: 'takes', name: 'takes', type: 'data', def: [] },
    { key: 'overdub', name: 'overdub (record into gaps only)', type: 'bool', def: false },
  ],
  variants: [
    { name: 'Time step', params: { segs: [SEG(0, 1)] }, synonyms: ['real time step'] },
    { name: 'Time clip', size: { w: 4 }, params: { segs: [SEG(0, 4)] } },
  ],
  buttons: c => [armButton(c, ARM)],
  content: ['segs'],
  shift: (c, dt) => ({ segs: segsOf(c).map(n => ({ ...n, t: +(n.t + dt).toFixed(6) })).filter(n => n.t >= 0 && n.t < c.w) }),
  cut: (p, a, b) => ({ segs: sliceItems(p.segs || [], a, b) }),
  join: parts => ({ segs: parts.flatMap(([p, x]) => (p.segs || []).map(n => ({ ...n, t: n.t + x }))) }),
  fit: c => { c.params.segs = sliceItems(c.params.segs || [], 0, c.w); },
  // A pass -> one segment per run of W (split at 0 and at jumps); start = the first value, speed = the average slope.
  take(c, pts, block) {
    const sr = c.sr || 48000, segs = [];
    let run = [];
    const close = () => {
      if (run.length > 1) {
        const a = run[0], b = run[run.length - 1], secs = (b[2] - a[2]) / sr, speed = secs > 0 ? (b[1] - a[1]) / secs : 1;
        const step = (b[0] - a[0]) / (run.length - 1), t = Math.max(0, a[0] - step);
        segs.push({ t: +t.toFixed(4), d: +(b[0] - t).toFixed(4), start: +Math.max(0, a[1] - speed * block / sr).toFixed(4), speed: +speed.toFixed(3) });
      }
      run = [];
    };
    for (const r of pts) {
      if (r[1] <= 0 || (run.length > 1 && Math.abs((r[1] - run[run.length - 1][1]) - (run[run.length - 1][1] - run[run.length - 2][1])) > 0.05)) close();
      if (r[1] > 0) run.push(r);
    }
    close();
    return c.params.overdub ? { segs: overdubItems(c.params.segs || [], segs) } : { segs };
  },
  init: c => ({ segs: sortItems(segsOf(c)), cur: null, t: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], dt = 1 / c.sr;
    if (record(c, n, ARM, (c, i) => W[i])) return;
    for (let i = 0; i < n; i++) {
      const p = pos(c, i);
      if (p < 0) { st.cur = null; E[i] = W[i]; continue; }
      const s = itemAt(st.segs, p);
      if (!s) { st.cur = null; E[i] = 0; continue; }
      if (s !== st.cur) { st.cur = s; st.t = 0; }
      st.t += dt;
      const v = s.start + s.speed * st.t;
      E[i] = v > 0 ? v : 0;
    }
  },
  draw(g, c, ui) {
    const r0 = ui.cell(0, 0), s = r0.s, top = r0.y + s * 0.3, h = s * 0.5;
    let at = null;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { at = j + l.last; break; } }
    for (const sg of segsOf(c)) {
      const on = at !== null && at > sg.t && at <= sg.t + sg.d, x0 = r0.x + sg.t * s, w = Math.min(sg.d, c.w - sg.t) * s;
      g.strokeStyle = ui.hsl(ui.hue, 85, on ? 78 : 60, ui.dim); g.lineWidth = 1.6; g.beginPath();
      const up = sg.speed >= 0;
      g.moveTo(x0 + 1, up ? top + h : top); g.lineTo(x0 + w - 1, up ? top + h - h * Math.min(1, Math.abs(sg.speed) / 2 + 0.25) : top + h * Math.min(1, Math.abs(sg.speed) / 2 + 0.25));
      g.stroke();
      if (w > s * 0.6) ui.fitText((sg.start ? sg.start.toFixed(2) + 's ' : '') + '×' + +sg.speed.toFixed(2), x0 + w / 2, r0.y + s * 0.9, s * 0.1, w * 0.9, ui.hsl(ui.hue, 30, 62, ui.dim));
    }
    if (at !== null) { const x = r0.x + at * s; g.strokeStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + h); g.stroke(); }
    if (c.knobs[ARM] >= 0.5) { g.fillStyle = ui.hsl(0, 85, 60); g.beginPath(); g.arc(r0.x + s * 0.11, r0.y + s * 0.89, s * 0.06, 0, 7); g.fill(); }
  },
};
