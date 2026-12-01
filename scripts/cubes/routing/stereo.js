import { fill, knob, fmt, dbToGain, svg } from '../lib.js';

const panL = p => Math.cos((Math.max(-1, Math.min(1, p)) + 1) * Math.PI / 4), panR = p => Math.sin((Math.max(-1, Math.min(1, p)) + 1) * Math.PI / 4);

export default {
  type: 'routing/stereo', name: 'Stereo mixer', category: 'routing',
  synonyms: ['pan', 'mixer', 'stereo', 'left right', 'balance', 'sum'],
  symbol: svg('<path d="M4 6v12M10 6v12" opacity=".5"/><rect x="2.5" y="12" width="3" height="3" fill="currentColor"/><rect x="8.5" y="8" width="3" height="3" fill="currentColor"/><path d="M15 12h6M17 9l-3 3 3 3M19 9l3 3-3 3" stroke-width="1.2"/>'),
  help: 'Mixes mono inputs W into a stereo pair: left on E0, right on E1. Each row has a volume and an equal-power pan (-1 left, 0 centre, +1 right).',
  size: { w: 2, h: 4 }, resize: { w: [2, 2], h: [2, 16] },
  ports: c => ({ W: fill(c.h, 'audio'), E: fill(c.h, 'audio') }),
  knobs: c => fill(c.h * 2, q => (q < c.h
    ? knob(0, q, { name: 'volume', min: -60, max: 12, def: 0, step: 0.1, unit: 'dB', fmt: fmt.db })
    : knob(1, q - c.h, { name: 'pan', min: -1, max: 1, def: 0, step: 0.01, ui: 'number' }))),
  process(c, n) {
    const h = c.h, L = c.E[0], R = c.E[1];
    for (let k = 2; k < h; k++) c.E[k].fill(0, 0, n);
    const a = [], b = [];
    for (let k = 0; k < h; k++) {
      const v0 = dbToGain(c.k0[k]), v1 = dbToGain(c.k[k]);
      a.push([v0 * panL(c.k0[h + k]), v1 * panL(c.k[h + k])]); b.push([v0 * panR(c.k0[h + k]), v1 * panR(c.k[h + k])]);
    }
    for (let i = 0; i < n; i++) {
      const t = i / n; let l = 0, r = 0;
      for (let k = 0; k < h; k++) { const x = c.W[k][i]; l += x * (a[k][0] + (a[k][1] - a[k][0]) * t); r += x * (b[k][0] + (b[k][1] - b[k][0]) * t); }
      L[i] = l; R[i] = r;
    }
  },
  bypass(c, n) { for (let k = 0; k < c.h; k++) c.E[k].fill(0, 0, n); },
};
