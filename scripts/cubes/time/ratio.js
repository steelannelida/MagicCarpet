import { knob, port, isTrigger, wrap01, clamp, fmt, svgText } from '../lib.js';

const int = v => Math.round(clamp(+v || 1, 1, 64));
const nm = c => [int(c && c.knobs && c.knobs[0] !== undefined ? c.knobs[0] : 2), int(c && c.knobs && c.knobs[1] !== undefined ? c.knobs[1] : 1)];
// Two number knobs side by side in the one cell, shown as N:M.
const half = (name, def, part) => knob(0, 0, { name, min: 1, max: 64, def, step: 1, scale: 'int', ui: 'number', fmt: fmt.int, part, px: 12 });

const V = (name, num, den, synonyms) => ({ name, knobs: [num, den], synonyms });

export default {
  type: 'time/ratio', name: 'Ramp ratio', category: 'time',
  synonyms: ['multiply', 'divide', 'faster', 'slower', 'clock multiplier', 'clock divider', 'subdivide', 'bar', 'count', 'times', 'polyrhythm'],
  symbol: c => { const [n, m] = nm(c), t = n + ':' + m; return svgText(t, t.length > 3 ? 9 : 12); },
  help: 'Turns M ramps on W into N ramps on E, phase-locked (2:1 = twice as fast, 1:4 = one ramp per bar of four, 3:2 for polyrhythms). Drag N or M to change it. Each restart of W moves on one part of M; stopping W resets the count.',
  knobs: () => [half('N', 2, [0, 0.5]), half('M', 1, [0.5, 1])],
  variants: [
    V('Ramp 2:1', 2, 1, ['double', 'twice', 'faster', '×2']), V('Ramp 3:1', 3, 1, ['×3']), V('Ramp 4:1', 4, 1, ['×4']),
    V('Ramp 1:2', 1, 2, ['half', '÷2']), V('Ramp 1:3', 1, 3, ['÷3']), V('Ramp 1:4', 1, 4, ['bar', '÷4']),
    V('Ramp 3:2', 3, 2, ['hemiola']), V('Ramp 2:3', 2, 3),
  ],
  ports: () => ({ W: [port('ramp')], E: [port('ramp')] }),
  init: () => ({ prev: 0, count: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], N = int(c.k[0]), M = int(c.k[1]);
    for (let i = 0; i < n; i++) {
      const x = W[i];
      if (x > 0) {
        if (st.prev > 0 && isTrigger(st.prev, x)) st.count = (st.count + 1) % M;
        if (st.count >= M) st.count = 0;
        E[i] = wrap01((st.count + x) / M * N);
      } else { st.count = 0; E[i] = 0; }
      st.prev = x;
    }
  },
  draw(g, c, ui) {
    const r = ui.cell(0, 0);
    ui.fitText(':', r.x + r.s / 2, r.y + r.s * 0.54, r.s * 0.24, r.s * 0.2, ui.hsl(ui.hue, 40, c.on ? 70 : 45, ui.dim));
  },
};
