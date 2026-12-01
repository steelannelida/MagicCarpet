import { svgText } from '../lib.js';
import { binaryCube, OPS } from './util.js';

export default binaryCube({
  type: 'math/divide', name: 'Divide', synonyms: ['quotient', 'ratio', 'over', '/'],
  symbol: svgText('÷', 18),
  help: 'E = W ÷ (N + knob). Dividing by 0 gives 0. N starts disabled; the knob is a constant divisor (1 = pass W through).',
  fn: OPS['÷'], def: 1, knobName: 'by',
});
