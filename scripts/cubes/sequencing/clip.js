import { fill, mtof, svg } from '../lib.js';

// Clip: a sequence of notes laid out under a timeline header, like a clip on a DAW track.
// Time is counted in columns: a note {t, d, p, v} starts at column position t (0 = the clip's left edge), lasts d
// columns, has MIDI pitch p and plays on voice v (the cube's row). The content is as long as the clip.
export const clipNotes = c => ((c.params && c.params.notes) || []).filter(n => n.t < c.w && n.v < c.h);
// Keep only what fits the clip's size (notes past the right edge are cut, voices past the bottom dropped).
export const fitNotes = (notes, w, h) => notes.filter(n => n.t < w && n.v < h).map(n => (n.t + n.d > w ? { ...n, d: w - n.t } : n));

export default {
  type: 'sequencing/clip', name: 'Clip', category: 'sequencing',
  synonyms: ['clip', 'pattern', 'sequence', 'melody', 'piano roll', 'riff', 'phrase', 'region', 'record'],
  symbol: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 15h4M9 11h5M13 8h5" stroke-width="2.2"/>'),
  help: 'A clip of notes under a sequencer: while the step ramps arrive on N, it plays its notes along its columns (each row is a voice) to E; '
    + 'otherwise each E passes its W, so a row of clips carries whichever is playing. Edit the notes in the bottom panel; '
    + 'split at the cursor (⌘E), join neighbours (⌘J). Resizing pads or cuts the content on the right.',
  size: { w: 4, h: 1 }, resize: { w: [1, 64], h: [1, 8] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: fill(c.h, 'note'), N: fill(c.w, 'ramp'), E: fill(c.h, 'note') }),
  params: [{ key: 'notes', name: 'notes', type: 'data', def: [{ t: 0, d: 1, p: 60, v: 0 }] }],
  fit: c => { c.params.notes = fitNotes(c.params.notes || [], c.w, c.h); },
  init: c => ({
    voices: Array.from({ length: c.h }, (_, v) => clipNotes(c).filter(n => n.v === v).map(n => ({ ...n, d: Math.min(n.d, c.w - n.t) })).sort((a, b) => a.t - b.t)),
    phase: new Float64Array(c.h), cur: new Array(c.h).fill(null),
  }),
  process(c, n) {
    const st = c.state, w = c.w, sr = c.sr;
    for (let i = 0; i < n; i++) {
      let pos = -1;
      for (let j = 0; j < w; j++) { const x = c.N[j][i]; if (x > 0) { pos = j + x; break; } }
      for (let v = 0; v < c.h; v++) {
        const E = c.E[v];
        if (pos < 0) { st.cur[v] = null; E[i] = c.W[v][i]; continue; }
        let note = null;
        for (const q of st.voices[v]) { if (q.t >= pos) break; if (pos <= q.t + q.d) note = q; }
        if (!note) { st.cur[v] = null; E[i] = 0; continue; }
        if (note !== st.cur[v]) { st.cur[v] = note; st.phase[v] = 0; }
        let ph = st.phase[v] + mtof(note.p) / sr;
        if (ph > 1) ph -= 1;
        st.phase[v] = ph; E[i] = ph;
      }
    }
  },
  // A small piano roll per voice row: bars at their time and pitch, a playhead while playing.
  draw(g, c, ui) {
    const notes = clipNotes(c), s = ui.cell(0, 0).s, x0 = ui.cell(0, 0).x;
    let pos = null;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { pos = j + l.last; break; } }
    g.strokeStyle = ui.hsl(ui.hue, 25, 30, ui.dim); g.lineWidth = 1; g.beginPath();
    for (let j = 1; j < c.w; j++) { const x = Math.round(x0 + j * s) + 0.5; g.moveTo(x, ui.cell(0, 0).y + s * 0.2); g.lineTo(x, ui.cell(0, c.h - 1).y + s * 0.94); }
    g.stroke();
    for (let v = 0; v < c.h; v++) {
      const r = ui.cell(0, v), vn = notes.filter(q => q.v === v);
      const top = r.y + s * 0.24, h = s * 0.68;
      if (!vn.length) continue;
      const lo = Math.min(...vn.map(q => q.p)) - 1, hi = Math.max(...vn.map(q => q.p)) + 1, span = Math.max(12, hi - lo), mid = (lo + hi) / 2;
      const bar = Math.max(2, Math.min(h / span, s * 0.08));
      for (const q of vn) {
        const y = top + h / 2 - (q.p - mid) / span * (h - bar) - bar / 2, on = pos !== null && pos > q.t && pos <= q.t + q.d;
        g.fillStyle = ui.hsl(ui.hue, 85, on ? 78 : 60, ui.dim);
        g.fillRect(x0 + q.t * s + 1, y, Math.max(2, Math.min(q.d, c.w - q.t) * s - 2), bar);
      }
    }
    if (pos !== null) {
      const x = x0 + pos * s;
      g.strokeStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.beginPath(); g.moveTo(x, ui.cell(0, 0).y + s * 0.2); g.lineTo(x, ui.cell(0, c.h - 1).y + s * 0.94); g.stroke();
    }
  },
};
