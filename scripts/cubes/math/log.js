import { svgText } from '../lib.js';
import { binaryCube, logb } from './util.js';

export default binaryCube({
  type: 'math/log', name: 'Logarithm', synonyms: ['ln', 'log', 'logarithm', 'base'],
  symbol: svgText('log', 11),
  help: 'E = log of W in base N + knob (default e). W ≤ 0 or an invalid base (≤ 0 or 1) gives 0.',
  fn: logb, def: Math.E, knobName: 'base',
});
