import { same, fill, svgText, finite } from '../lib.js';

const OPS = ['sum', 'product', 'min', 'max', 'and', 'or'];
const SYM = { sum: 'Σ', product: 'Π', min: 'min', max: 'max', and: '∧', or: '∨' };
const LOGIC = new Set(['and', 'or']);
const opOf = c => (c.params && OPS.includes(c.params.op) ? c.params.op : 'sum');

// Many rows in, one value out: E0 combines the connected inputs W_i. Other outputs are declared and silent.
export default {
  type: 'math/reduce', name: 'Reduce', category: 'math',
  synonyms: ['sum', 'total', 'mix', 'product', 'minimum', 'maximum', 'all', 'any', 'fold', 'combine', 'many'],
  symbol: c => { const o = opOf(c); return svgText(SYM[o], o.length > 1 && o !== 'sum' && o !== 'product' && o !== 'and' && o !== 'or' ? 9 : 18); },
  help: 'Combines all connected inputs W into E0: sum, product, min, max, and, or. Unconnected rows are ignored; with none connected E0 is 0. Stretch it to add more rows.',
  size: { w: 1, h: 4 }, resize: { w: [1, 1], h: [2, 16] },
  ports: c => ({ W: fill(c.h, 'any'), E: ['control', ...fill(c.h - 1, 'control')].map((t, i) => (i === 0 && !LOGIC.has(opOf(c)) ? same('W0') : t)) }),
  params: [{ key: 'op', name: 'operation', type: 'enum', def: 'sum', options: OPS.map(v => ({ value: v, label: v })) }],
  variants: OPS.map(op => ({ name: 'reduce ' + op, params: { op }, synonyms: [op] })),
  process(c, n) {
    const op = opOf(c), E = c.E[0], idx = [];
    for (let i = 0; i < c.h; i++) if (c.Wc[i]) idx.push(c.W[i]);
    for (let i = 1; i < c.h; i++) c.E[i].fill(0, 0, n);
    if (!idx.length) { E.fill(0, 0, n); return; }
    for (let s = 0; s < n; s++) {
      let a = idx[0][s];
      if (op === 'and' || op === 'or') a = +(a > 0);
      for (let m = 1; m < idx.length; m++) {
        const v = idx[m][s];
        if (op === 'sum') a += v; else if (op === 'product') a *= v;
        else if (op === 'min') a = Math.min(a, v); else if (op === 'max') a = Math.max(a, v);
        else if (op === 'and') a = a && v > 0 ? 1 : 0; else a = a || v > 0 ? 1 : 0;
      }
      E[s] = finite(a);
    }
  },
};
