import { knob, fill, fmt, mtof, svg } from '../lib.js';

// Note step: while its step plays (any N > 0) it sends a note (wrapped phase at its pitch) to E; otherwise E = W.
export default {
  type: 'sequencing/note', name: 'Note step', category: 'sequencing',
  synonyms: ['note', 'step', 'pitch', 'melody', 'ratchet', 'repeat'],
  symbol: svg('<ellipse cx="9" cy="16" rx="3.6" ry="2.6" transform="rotate(-20 9 16)" fill="currentColor"/><path d="M12.4 15V4"/>'),
  help: 'While a step ramp arrives on N, sends a note at its pitch to E; otherwise passes W to E, so a row of steps carries whichever note is playing. '
    + 'N always passes to S. Stretch it over several steps for a longer note (the phase keeps running). Repeats play the note 2-4 times within each step; gate length shortens each note.',
  size: { w: 1, h: 1 }, resize: { w: [1, 16], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: ['note'], N: fill(c.w, 'ramp'), E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'pitch', min: 12, max: 120, def: 60, step: 1, unit: 'note', ui: 'staff', fmt: fmt.note })],
  params: [
    { key: 'repeats', name: 'repeats', type: 'enum', def: 1, options: [1, 2, 3, 4].map(v => ({ value: v, label: '×' + v })) },
    { key: 'gate', name: 'gate length', type: 'number', def: 1, min: 0.05, max: 1, step: 0.05 },
  ],
  init: () => ({ phase: 0, active: false, key: -1 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], w = c.w;
    const r = c.params.repeats || 1, gate = c.params.gate === undefined ? 1 : c.params.gate;
    const f0 = mtof(c.k0[0]) / c.sr, f1 = mtof(c.k[0]) / c.sr;
    for (let i = 0; i < n; i++) {
      let col = -1, x = 0;
      for (let j = 0; j < w; j++) { const v = c.N[j][i]; if (v > 0) { col = j; x = v; break; } }
      if (col < 0) { st.active = false; E[i] = W[i]; continue; }
      let pos, key;
      if (r > 1) { const sub = x * r, si = Math.ceil(sub) - 1; pos = sub - si; key = col * r + si; }
      else { pos = (col + x) / w; key = 0; }
      if (!st.active || key !== st.key) st.phase = 0;
      st.active = true; st.key = key;
      if (pos > gate) { E[i] = 0; continue; }
      let ph = st.phase + f0 + (f1 - f0) * (i / n);
      if (ph > 1) ph -= 1;
      st.phase = ph; E[i] = ph;
    }
  },
  draw(g, c, ui) {
    let col = -1, p = 0;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) { col = j; p = l.last; break; } }
    ui.staff(ui.cell(0, 0), c.knobs[0], { on: c.on, active: col >= 0, playhead: col === 0 ? p : null });
    for (let j = 1; j < c.w; j++) {                       // held note: a bar across the extra steps
      const r = ui.cell(j, 0);
      g.fillStyle = ui.hsl(ui.hue, 80, col >= 0 && c.on ? 70 : 50, c.on ? 0.8 : 0.35);
      g.fillRect(r.x, r.y + r.s * 0.5, r.s * (j === c.w - 1 ? 0.8 : 1), r.s * 0.05);
      if (col === j) { g.fillStyle = ui.hsl(ui.hue, 60, 85, 0.6); g.fillRect(r.x + p * r.s, r.y + r.s * 0.25, 1, r.s * 0.55); }
    }
    const reps = c.params.repeats || 1;
    if (reps > 1) { const r = ui.cell(c.w - 1, 0); ui.text('×' + reps, r.x + r.s * 0.88, r.y + r.s * 0.3, r.s * 0.11, ui.hsl(ui.hue, 70, 75), 'right'); }
  },
};
