import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/power', name: 'Power', synonyms: ['pow', 'exponent', 'square', 'root', '^'],
  symbol: svgText('xʸ', 15),
  help: 'E = W ^ (N + knob). Invalid results (e.g. a negative base with a fractional exponent) give 0. The knob is the exponent (1 = pass W through).',
  fn: Math.pow, def: 1, knobName: 'exponent',
});
