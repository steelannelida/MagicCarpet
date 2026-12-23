import { port, fill, isTrigger, svg } from '../lib.js';

const picked = new WeakMap();   // last selected step seen by draw, per cube object

// Triggered sequencer: a trigger on N_j selects step j; the selected step gets the grid ramp.
export default {
  type: 'sequencing/triggered', name: 'Triggered sequencer', category: 'sequencing',
  synonyms: ['trigger', 'select', 'switch', 'pattern', 'step select', 'jump'],
  symbol: svg('<rect x="3" y="12" width="4" height="8"/><rect x="10" y="12" width="4" height="8"/><rect x="17" y="12" width="4" height="8"/><path d="M12 3v6M9.5 6.5L12 9l2.5-2.5"/>'),
  help: 'Sends the ramp on W down the selected step\'s S; the other steps get 0. A trigger on a step\'s N selects that step, either at the next restart of the ramp or immediately (setting "switch"). E passes W on.',
  size: { w: 4, h: 1 }, resize: { w: [1, 32], h: [1, 1] },
  toggle: 'off = all steps silent, W passes to E',
  params: [{ key: 'sync', name: 'switch', type: 'enum', def: 'next', options: [{ value: 'next', label: 'at next restart' }, { value: 'now', label: 'immediately' }] }],
  ports: c => ({ W: [port('ramp', { name: 'beat' })], N: fill(c.w, port('level', { name: 'select' })), E: [port('ramp', { name: 'beat' })], S: fill(c.w, port('ramp', { name: 'step' })) }),
  init: c => ({ sel: 0, pending: -1, prevW: 0, prevN: new Float64Array(c.w) }),
  process(c, n) {
    const st = c.state, W = c.W[0], now = c.params.sync === 'now';
    for (let i = 0; i < n; i++) {
      const x = W[i];
      for (let j = 0; j < c.w; j++) {
        const v = c.N[j][i];
        if (isTrigger(st.prevN[j], v)) { if (now || x <= 0) { st.sel = j; st.pending = -1; } else st.pending = j; }
        st.prevN[j] = v;
      }
      if (isTrigger(st.prevW, x) && st.pending >= 0) { st.sel = st.pending; st.pending = -1; }
      st.prevW = x;
      for (let j = 0; j < c.w; j++) c.S[j][i] = j === st.sel && x > 0 ? x : 0;
      c.E[0][i] = x;
    }
  },
  bypass(c, n) {
    c.E[0].set(c.Wr[0].subarray(0, n));
    for (let j = 0; j < c.w; j++) c.S[j].fill(0, 0, n);
  },
  // The selected step is highlighted; its bar shows the running ramp.
  draw(g, c, ui) {
    let sel = picked.get(c) || 0;
    for (let j = 0; j < c.w; j++) { const l = ui.live('S' + j); if (l && l.last > 0) sel = j; }
    picked.set(c, sel);
    for (let j = 0; j < c.w; j++) {
      const r = ui.cell(j, 0), live = ui.live('S' + j), p = live ? live.last : 0, on = j === sel;
      if (on) { g.fillStyle = ui.hsl(ui.hue, 80, 55, 0.2); g.fillRect(r.x + 1, r.y + 1, r.s - 2, r.s - 2); }
      g.fillStyle = ui.hsl(ui.hue, 85, 60, on ? 0.9 : 0.25);
      g.fillRect(r.x + r.s * 0.08, r.y + r.s * 0.95, r.s * 0.84 * (on && p > 0 ? p : 1), r.s * 0.03);
      ui.text(String(j + 1), r.x + r.s * 0.1, r.y + r.s * 0.11, r.s * 0.1, ui.hsl(ui.hue, 50, on ? 90 : 55), 'left');
    }
  },
};
