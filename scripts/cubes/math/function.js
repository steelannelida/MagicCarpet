import { same, svgText, finite } from '../lib.js';

const FN = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  exp: Math.exp, ln: Math.log, log2: Math.log2, log10: Math.log10, sqrt: Math.sqrt,
  abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil, trunc: Math.trunc,
  frac: x => x - Math.floor(x), neg: x => -x, not: x => +(x <= 0),
};
const NAMES = Object.keys(FN);
const fnOf = c => (c.params && FN[c.params.fn] ? c.params.fn : 'sin');

export default {
  type: 'math/function', name: 'Function', category: 'math',
  synonyms: ['sine', 'cosine', 'tangent', 'logarithm', 'square root', 'absolute', 'round', 'fraction', 'negate', 'invert', 'trig', 'unary'],
  symbol: c => { const f = fnOf(c); return svgText(f, f.length <= 3 ? 11 : f.length === 4 ? 9 : 7.5); },
  help: 'E = f(W) for the function chosen in the inspector: trig and hyperbolic functions (with inverses), exp, ln, log2, log10, sqrt, abs, sign, floor, ceil, trunc, frac, neg, not. Invalid input (e.g. sqrt of a negative) gives 0.',
  ports: c => ({ W: ['any'], E: [fnOf(c) === 'not' ? 'control' : same('W0')] }),
  params: [{ key: 'fn', name: 'function', type: 'enum', def: 'sin', options: NAMES.map(v => ({ value: v, label: v })) }],
  variants: NAMES.map(fn => ({ name: fn, params: { fn }, synonyms: fn === 'not' ? ['invert', 'inverse gate'] : undefined })),
  process(c, n) {
    const f = FN[fnOf(c)], W = c.W[0], E = c.E[0];
    for (let i = 0; i < n; i++) E[i] = finite(f(W[i]));
  },
};
