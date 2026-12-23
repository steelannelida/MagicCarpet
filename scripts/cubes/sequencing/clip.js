import { port, knob, fill, mtof, phaseInc, ftom, svg } from '../lib.js';
import { pos, interp, itemAt, sortItems, sliceItems, slicePoints, simplify, overdubItems, record, armKnob, armButton } from './cliplib.js';

// Note clip: one voice of notes {t, d, p} (start and length in columns, MIDI pitch) plus a bend lane [[t, semitones]]
// for glides and vibrato. Knob 0 transposes while dragged on the staff and is baked into the notes on release.
const TR = 0, ARM = 1;
const notesOf = c => (c.params && c.params.notes) || [];
const bendOf = c => (c.params && c.params.bend) || [];
// Notes small and close enough to read on a staff (at most 4 per column, within about an octave and a half).
export const onStaff = c => { const ps = notesOf(c).map(n => n.p); return ps.length <= 4 * c.w && (!ps.length || Math.max(...ps) - Math.min(...ps) <= 19) && !bendOf(c).length; };
const NOTE = (t, d, p = 60) => ({ t, d, p });

export default {
  type: 'sequencing/clip', name: 'Note clip', category: 'sequencing',
  synonyms: ['clip', 'note', 'step', 'pattern', 'sequence', 'melody', 'piano roll', 'riff', 'phrase', 'record', 'pitch', 'ratchet', 'repeat'],
  symbol: c => {                                   // one note, beamed repeats in one column, or a clip
    const ns = notesOf(c || {});
    if (c && c.w > 1) return svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 15h4M9 11h5M13 8h5" stroke-width="2.2"/>');
    const r = Math.max(1, Math.min(4, ns.length));
    if (r === 1) return svg('<ellipse cx="9" cy="16" rx="3.6" ry="2.6" transform="rotate(-20 9 16)" fill="currentColor"/><path d="M12.4 15V4"/>');
    const xs = Array.from({ length: r }, (_, k) => 4 + k * (r === 2 ? 11 : 16 / (r - 1)));
    const heads = xs.map(x => `<ellipse cx="${x}" cy="18" rx="2.4" ry="1.8" transform="rotate(-20 ${x} 18)" fill="currentColor"/><path d="M${x + 2.2} 17.5V6"/>`).join('');
    const beams = r > 2 ? 2 : 1, last = xs[r - 1] + 2.2;
    return svg(heads + Array.from({ length: beams }, (_, b) => `<path d="M${xs[0] + 2.2} ${6 + b * 3}H${last}" stroke-width="2.2"/>`).join('') + (r === 3 ? '<text x="12" y="3.5" font-size="5" fill="currentColor" stroke="none" text-anchor="middle">3</text>' : ''));
  },
  help: 'Notes under a sequencer: while the step ramps arrive on N it plays its notes along its columns to E; otherwise E = W, so a row of clips carries whichever is playing. '
    + 'Drag the staff to transpose (all selected clips move together), ⌘+drag sideways to shift the notes in time. Edit notes and bends in the bottom panel. '
    + '● arms recording: the clip passes W through and records it while it plays. Resizing pads or cuts the content on the right; ⌘E splits at the cursor, ⌘J joins.',
  size: { w: 1, h: 1 }, resize: { w: [1, 64], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: [port('note', { name: 'from clips on the left' })], N: fill(c.w, port('ramp', { name: 'step' })), E: [port('note', { name: 'clip out' })] }),
  knobs: () => [knob(0, 0, { name: 'transpose', min: -48, max: 48, def: 0, step: 1, scale: 'int', unit: 'st', ui: 'staff', bake: true }), armKnob()],
  params: [
    { key: 'notes', name: 'notes', type: 'data', def: [NOTE(0, 1)] },
    { key: 'bend', name: 'bend', type: 'data', def: [] },
    { key: 'takes', name: 'takes', type: 'data', def: [] },
    { key: 'overdub', name: 'overdub (record into gaps only)', type: 'bool', def: false },
  ],
  variants: [
    { name: 'Note', params: { notes: [NOTE(0, 1)] } },
    ...[2, 3, 4].map(r => ({ name: `Note ×${r}`, params: { notes: Array.from({ length: r }, (_, k) => NOTE(k / r, 1 / r)) }, synonyms: ['repeat', 'ratchet', r === 3 ? 'triplet' : 'roll'] })),
    { name: 'Note clip', size: { w: 4 }, params: { notes: [NOTE(0, 1)] }, synonyms: ['clip', 'piano roll'] },
  ],
  buttons: c => [armButton(c, ARM)],
  // content edits shared with the grid tools and the editor
  content: ['notes', 'bend'],
  bake: (c, semis) => ({ notes: notesOf(c).map(n => ({ ...n, p: Math.max(0, Math.min(127, n.p + semis)) })) }),
  shift: (c, dt) => ({ notes: notesOf(c).map(n => ({ ...n, t: +(n.t + dt).toFixed(6) })).filter(n => n.t >= 0 && n.t < c.w), bend: bendOf(c).map(([t, v]) => [+(t + dt).toFixed(6), v]) }),
  cut: (p, a, b) => ({ notes: sliceItems(p.notes || [], a, b), bend: (p.bend || []).length ? slicePoints(p.bend, a, b) : [] }),
  join: parts => ({ notes: parts.flatMap(([p, x]) => (p.notes || []).map(n => ({ ...n, t: n.t + x }))), bend: parts.some(([p]) => (p.bend || []).length) ? parts.flatMap(([p, x, w]) => ((p.bend || []).length ? p.bend : [[0, 0], [w, 0]]).map(([t, v]) => [t + x, v])) : [] }),
  fit: c => { const p = c.params; p.notes = sliceItems(p.notes || [], 0, c.w); p.bend = (p.bend || []).filter(([t]) => t <= c.w); },
  // A recorded pass [[pos, midi or 0, samples]...] -> notes (split at silences and pitch jumps) and bends (the rest).
  take(c, pts, block) {
    const step = pts.length > 1 ? Math.max(1e-4, (pts[pts.length - 1][0] - pts[0][0]) / (pts.length - 1)) : 1 / 64, notes = [], bend = [];
    let run = [];
    const close = () => {
      if (!run.length) return;
      const ms = run.map(r => r[1]).sort((a, b) => a - b), p = Math.round(ms[ms.length >> 1]);
      const t = +run[0][0].toFixed(4), d = +Math.min(c.w - t, run[run.length - 1][0] - run[0][0] + step).toFixed(4);
      if (d > 0) notes.push({ t, d, p });
      const res = simplify(run.map(([x, m]) => [x, m - p]), 0.12);
      if (res.some(([, v]) => Math.abs(v) > 0.15)) bend.push([+(t - 1e-3).toFixed(4), 0], ...res, [+(t + d + 1e-3).toFixed(4), 0]);
      run = [];
    };
    for (const r of pts) {
      if (r[1] <= 0) { close(); continue; }
      if (run.length && Math.abs(r[1] - run[run.length - 1][1]) > 0.6) close();
      run.push(r);
    }
    close();
    const p = c.params;
    return p.overdub ? { notes: overdubItems(p.notes || [], notes), bend: p.bend || [] } : { notes, bend };
  },
  init: c => ({ notes: sortItems(notesOf(c)), bend: bendOf(c), cur: null, phase: 0, pw: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0];
    if (record(c, n, ARM, (c, i) => { const x = W[i], inc = phaseInc(W[i - 1] || 0, x); return x > 0 && inc > 0 ? +ftom(inc * c.sr).toFixed(3) : 0; })) return;
    const tr = c.k[TR];
    for (let i = 0; i < n; i++) {
      const p = pos(c, i);
      if (p < 0) { st.cur = null; E[i] = W[i]; continue; }
      const note = itemAt(st.notes, p);
      if (!note) { st.cur = null; E[i] = 0; continue; }
      if (note !== st.cur) { st.cur = note; st.phase = 0; }
      let ph = st.phase + mtof(note.p + tr + interp(st.bend, p)) / c.sr;
      if (ph > 1) ph -= 1;
      st.phase = ph; E[i] = ph;
    }
  },
  // On the staff when it reads well, else a small piano roll; a playhead while playing; ● when armed.
  draw(g, c, ui) {
    const r0 = ui.cell(0, 0), s = r0.s, tr = c.knobs[TR] || 0, notes = notesOf(c).map(n => ({ ...n, p: n.p + tr }));
    let at = null;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { at = j + l.last; break; } }
    if (onStaff(c)) ui.staff(r0, notes, { on: c.on, active: at !== null, pos: at !== null ? at / c.w : null, cells: c.w });
    else {
      const top = r0.y + s * 0.24, h = s * 0.6;
      g.strokeStyle = ui.hsl(ui.hue, 25, 30, ui.dim); g.lineWidth = 1; g.beginPath();
      for (let j = 1; j < c.w; j++) { const x = Math.round(r0.x + j * s) + 0.5; g.moveTo(x, top - s * 0.04); g.lineTo(x, top + h + s * 0.04); }
      g.stroke();
      if (notes.length) {
        const lo = Math.min(...notes.map(q => q.p)) - 1, hi = Math.max(...notes.map(q => q.p)) + 1, span = Math.max(12, hi - lo), mid = (lo + hi) / 2;
        const bar = Math.max(2, Math.min(h / span, s * 0.08)), yOf = p => top + h / 2 - (p - mid) / span * (h - bar) - bar / 2;
        for (const q of notes) {
          const on = at !== null && at > q.t && at <= q.t + q.d;
          g.fillStyle = ui.hsl(ui.hue, 85, on ? 78 : 60, ui.dim);
          g.fillRect(r0.x + q.t * s + 1, yOf(q.p), Math.max(2, Math.min(q.d, c.w - q.t) * s - 2), bar);
        }
        const bend = bendOf(c);
        if (bend.length) {
          g.strokeStyle = ui.hsl(ui.hue, 60, 80, 0.7 * ui.dim); g.beginPath();
          for (let k = 0; k <= c.w * 16; k++) { const t = k / 16, x = r0.x + t * s, y = top + h - (interp(bend, t) / 24 + 0.5) * h; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
          g.stroke();
        }
      }
      if (at !== null) { const x = r0.x + at * s; g.strokeStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.beginPath(); g.moveTo(x, top - s * 0.04); g.lineTo(x, top + h + s * 0.04); g.stroke(); }
    }
    if (c.knobs[ARM] >= 0.5) { g.fillStyle = ui.hsl(0, 85, 60); g.beginPath(); g.arc(r0.x + s * 0.11, r0.y + s * 0.89, s * 0.06, 0, 7); g.fill(); }
  },
};
