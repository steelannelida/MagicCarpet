import { port, isTrigger, wrap01, clamp, svgText } from '../lib.js';

const get = (c, k, d) => Math.round(clamp(+(c.params && c.params[k]) || d, 1, 64));
// Short label: ×N when M = 1, ÷M when N = 1, otherwise N:M.
export const ratioLabel = (n, m) => (m === 1 ? '×' + n : n === 1 ? '÷' + m : n + ':' + m);

const V = (name, num, den, synonyms) => ({ name, params: { num, den }, synonyms });

export default {
  type: 'time/ratio', name: 'Ramp ratio', category: 'time',
  synonyms: ['multiply', 'divide', 'faster', 'slower', 'clock multiplier', 'clock divider', 'subdivide', 'bar', 'count', 'times', 'polyrhythm'],
  symbol: c => { const n = get(c, 'num', 2), m = get(c, 'den', 1), t = ratioLabel(n, m); return svgText(t, t.length > 3 ? 9 : 12); },
  help: 'Turns M ramps on W into N ramps on E, phase-locked (×N faster when M = 1, ÷M slower when N = 1, 3:2 for polyrhythms). Each restart of W moves on one part of M; stopping W resets the count.',
  params: [
    { key: 'num', name: 'N (out)', type: 'number', def: 2, min: 1, max: 64, step: 1 },
    { key: 'den', name: 'M (in)', type: 'number', def: 1, min: 1, max: 64, step: 1 },
  ],
  variants: [
    V('Ramp ratio', 2, 1, ['ratio']),
    V('Ramp ×2', 2, 1, ['double', 'twice']), V('Ramp ×3', 3, 1), V('Ramp ×4', 4, 1),
    V('Ramp ÷2', 1, 2, ['half']), V('Ramp ÷3', 1, 3), V('Ramp ÷4', 1, 4, ['bar']),
    V('Ramp 3:2', 3, 2, ['hemiola']), V('Ramp 2:3', 2, 3),
  ],
  ports: () => ({ W: [port('ramp')], E: [port('ramp')] }),
  init: () => ({ prev: 0, count: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], E = c.E[0], N = get(c, 'num', 2), M = get(c, 'den', 1);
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
    const r = ui.cell(0, 0), t = ratioLabel(get(c, 'num', 2), get(c, 'den', 1));
    ui.fitText(t, r.x + r.s / 2, r.y + r.s * 0.5, r.s * 0.4, r.s * 0.8, ui.hsl(ui.hue, 60, c.on ? 80 : 50, ui.dim));
  },
};
