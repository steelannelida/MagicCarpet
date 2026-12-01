import { port, knob, fill, fmt, svg } from '../lib.js';

// Multistep sequencer: as the W ramp goes from 0 to 1, each step in turn sends its own (0,1] ramp down its S.
export default {
  type: 'sequencing/sequencer', name: 'Sequencer', category: 'sequencing',
  synonyms: ['step sequencer', 'multistep', 'steps', 'seq'],
  symbol: svg('<rect x="3" y="8" width="4" height="8"/><rect x="10" y="8" width="4" height="8"/><rect x="17" y="8" width="4" height="8"/><path d="M3 19h18"/>'),
  help: 'As the W ramp runs from 0 to 1 the steps play in turn: the playing step sends a (0,1] ramp down its S, the others send 0. '
    + 'Each step\'s knob (plus its N input) sets its relative length; 0 skips the step. E passes W on. Resize to change the number of steps.',
  size: { w: 8, h: 1 }, resize: { w: [1, 32], h: [1, 1] },
  toggle: 'off = all steps silent, W passes to E',
  ports: c => ({ W: ['ramp'], N: fill(c.w, 'control'), E: ['ramp'], S: fill(c.w, 'ramp') }),
  knobs: c => fill(c.w, j => knob(j, 0, { name: 'length', min: 0, max: 4, def: 1, step: 0.05, fmt: fmt.x })),
  init: c => ({ len: new Float64Array(c.w) }),
  process(c, n) {
    const W = c.W[0], w = c.w, len = c.state.len;
    for (let i = 0; i < n; i++) {
      const x = W[i], t = i / n;
      let total = 0;
      for (let j = 0; j < w; j++) { const L = c.k0[j] + (c.k[j] - c.k0[j]) * t + c.N[j][i]; len[j] = L > 0 ? L : 0; total += len[j]; }
      let active = -1, local = 0;
      if (x > 0 && total > 0) {
        const pos = Math.min(x, 1) * total;
        let cum = 0;
        for (let j = 0; j < w; j++) {
          if (len[j] > 0 && pos <= cum + len[j]) { active = j; local = (pos - cum) / len[j]; break; }
          cum += len[j];
        }
        if (active < 0) { for (let j = w - 1; j >= 0; j--) if (len[j] > 0) { active = j; local = 1; break; } }
        if (local <= 0) local = Number.MIN_VALUE;
      }
      for (let j = 0; j < w; j++) c.S[j][i] = j === active ? local : 0;
      c.E[0][i] = x;
    }
  },
  bypass(c, n) {
    c.E[0].set(c.Wr[0].subarray(0, n));
    for (let j = 0; j < c.w; j++) c.S[j].fill(0, 0, n);
  },
  // Step number and the running step ramp as a bar along the bottom of each cell.
  draw(g, c, ui) {
    for (let j = 0; j < c.w; j++) {
      const r = ui.cell(j, 0), live = ui.live('S' + j), p = live ? live.last : 0;
      if (p > 0) { g.fillStyle = ui.hsl(ui.hue, 80, 55, 0.18); g.fillRect(r.x + 1, r.y + 1, r.s - 2, r.s - 2); }
      g.fillStyle = ui.hsl(ui.hue, 85, 60, p > 0 ? 0.9 : 0.25);
      g.fillRect(r.x + r.s * 0.08, r.y + r.s * 0.95, (r.s * 0.84) * (p > 0 ? p : 1), r.s * 0.03);
      if (j > 0 || c.w === 1) ui.text(String(j + 1), r.x + r.s * 0.1, r.y + r.s * 0.11, r.s * 0.1, ui.hsl(ui.hue, 50, p > 0 ? 90 : 55), 'left');
    }
  },
};
