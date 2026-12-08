import { knob, fill, fmt, mtof, svg } from '../lib.js';

// Note step: while its step plays (any N > 0) it sends a note (wrapped phase at its pitch) to E; otherwise E = W.
export default {
  type: 'sequencing/note', name: 'Note step', category: 'sequencing',
  synonyms: ['note', 'step', 'pitch', 'melody', 'ratchet', 'repeat'],
  symbol: c => {                                   // a quarter note, or the repeats as beamed notes
    const r = Math.max(1, Math.round((c && c.params && c.params.repeats) || 1));
    if (r === 1) return svg('<ellipse cx="9" cy="16" rx="3.6" ry="2.6" transform="rotate(-20 9 16)" fill="currentColor"/><path d="M12.4 15V4"/>');
    const n = Math.min(r, 4), xs = Array.from({ length: n }, (_, k) => 4 + k * (n === 2 ? 11 : 16 / (n - 1)));
    const heads = xs.map(x => `<ellipse cx="${x}" cy="18" rx="2.4" ry="1.8" transform="rotate(-20 ${x} 18)" fill="currentColor"/><path d="M${x + 2.2} 17.5V6"/>`).join('');
    const beams = (n > 2 ? 2 : 1), last = xs[n - 1] + 2.2;
    return svg(heads + Array.from({ length: beams }, (_, b) => `<path d="M${xs[0] + 2.2} ${6 + b * 3}H${last}" stroke-width="2.2"/>`).join('') + (r === 3 ? '<text x="12" y="3.5" font-size="5" fill="currentColor" stroke="none" text-anchor="middle">3</text>' : ''));
  },
  help: 'While a step ramp arrives on N, sends a note at its pitch to E; otherwise passes W to E, so a row of steps carries whichever note is playing. '
    + 'N always passes to S. Stretch it over several steps for a longer note (the phase keeps running). Repeats split the whole length into equal notes (2 cells × 3 = triplets); gate length shortens each note; offset starts the note later (⌘+drag sideways on the staff).',
  size: { w: 1, h: 1 }, resize: { w: [1, 16], h: [1, 1] },
  toggle: 'off = bypass (E = W)',
  ports: c => ({ W: ['note'], N: fill(c.w, 'ramp'), E: ['note'] }),
  knobs: () => [knob(0, 0, { name: 'pitch', min: 12, max: 120, def: 60, step: 1, unit: 'note', ui: 'staff', fmt: fmt.note })],
  params: [
    { key: 'repeats', name: 'repeats', type: 'number', def: 1, min: 1, max: 32, step: 1 },
    { key: 'gate', name: 'gate length', type: 'number', def: 1, min: 0.05, max: 1, step: 0.05 },
    { key: 'offset', name: 'offset', type: 'number', def: 0, min: 0, max: 0.95, step: 0.0625 },
  ],
  variants: [1, 2, 3, 4].map(r => ({ name: r === 1 ? 'Note step' : `Note ×${r}`, params: { repeats: r }, synonyms: r > 1 ? ['repeat', 'ratchet', r === 3 ? 'triplet' : 'roll'] : [] })),
  init: () => ({ phase: 0, active: false, key: -1 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], w = c.w;
    const r = Math.max(1, Math.round(c.params.repeats || 1)), gate = c.params.gate === undefined ? 1 : c.params.gate;
    const off = Math.min(0.95, Math.max(0, c.params.offset || 0));
    const f0 = mtof(c.k0[0]) / c.sr, f1 = mtof(c.k[0]) / c.sr;
    for (let i = 0; i < n; i++) {
      let col = -1, x = 0;
      for (let j = 0; j < w; j++) { const v = c.N[j][i]; if (v > 0) { col = j; x = v; break; } }
      if (col < 0) { st.active = false; E[i] = W[i]; continue; }
      let pos = (col + x) / w, key = 0;              // repeats split the whole length, not each column
      if (pos <= off) { st.active = true; st.key = -1; E[i] = 0; continue; }   // offset: silent until the note starts
      pos = (pos - off) / (1 - off);
      if (r > 1) { const sub = pos * r; key = Math.min(r, Math.ceil(sub)) - 1; pos = sub - key; }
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
    ui.staff(ui.cell(0, 0), c.knobs[0], { on: c.on, active: col >= 0, pos: col >= 0 ? (col + p) / c.w : null, cells: c.w, repeats: Math.max(1, Math.round(c.params.repeats || 1)), offset: c.params.offset || 0 });
  },
};
