import { svgText } from '../lib.js';
import { binaryCube, OPS, esc } from './util.js';

const OPTS = ['>', '≥', '<', '≤', '=', '≠'];
const NAMES = { '>': 'greater than', '≥': 'at least', '<': 'less than', '≤': 'at most', '=': 'equal', '≠': 'not equal' };

export default binaryCube({
  type: 'math/compare', name: 'Compare', synonyms: ['greater', 'less', 'equal', 'threshold', 'comparator', 'condition', '>', '<', '='],
  symbol: c => svgText(esc((c.params && c.params.op) || '>'), 18),
  help: 'E = 1 if W compares true to N + knob (>, ≥, <, ≤, =, ≠), else 0. Pick the comparison in the inspector; the knob is the value compared against.',
  fnOf: c => OPS[(c.params && c.params.op) || '>'] || OPS['>'], def: 0, knobName: 'than', control: true,
  params: [{ key: 'op', name: 'compare', type: 'enum', def: '>', options: OPTS.map(v => ({ value: v, label: v })) }],
  variants: OPTS.map(op => ({ name: 'W ' + op + ' N', params: { op }, synonyms: [NAMES[op]] })),
});
