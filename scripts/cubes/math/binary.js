import { same, svgText, finite } from '../lib.js';
import { OPS, CONTROL_OPS, esc } from './util.js';

const LIST = ['+', '−', '×', '÷', 'mod', 'pow', 'min', 'max', '>', '<', '=', 'and', 'or', 'xor'];
const opOf = c => (c.params && LIST.includes(c.params.op) ? c.params.op : '+');

// Two rows: E0 = W0 op W1. E1 is declared and silent so W1 does not leak through.
export default {
  type: 'math/binary', name: 'Binary', category: 'math',
  synonyms: ['operator', 'calculator', 'arithmetic', 'two inputs', 'add', 'subtract', 'multiply', 'divide', 'compare', 'logic'],
  symbol: c => { const o = opOf(c); return svgText(esc(o), o.length > 1 ? 9 : 18); },
  help: 'E0 = W0 op W1 for the operation chosen in the inspector (+ − × ÷ mod pow min max > < = and or xor). Invalid results, such as dividing by 0, give 0.',
  size: { w: 1, h: 2 },
  ports: c => ({ W: ['any', 'any'], E: [CONTROL_OPS.has(opOf(c)) ? 'control' : same('W0'), 'control'] }),
  params: [{ key: 'op', name: 'operation', type: 'enum', def: '+', options: LIST.map(v => ({ value: v, label: v })) }],
  variants: LIST.map(op => ({ name: 'W0 ' + op + ' W1', params: { op } })),
  process(c, n) {
    const f = OPS[opOf(c)], A = c.W[0], B = c.W[1], E = c.E[0];
    for (let i = 0; i < n; i++) E[i] = finite(f(A[i], B[i]));
    c.E[1].fill(0, 0, n);
  },
};
