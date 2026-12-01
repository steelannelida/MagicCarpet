import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/minus', name: 'Minus', synonyms: ['subtract', 'difference', 'offset', '-'],
  symbol: svgText('−', 18),
  help: 'E = W − (N + knob). N starts disabled; the knob is a constant to subtract (0 = pass W through).',
  fn: (a, b) => a - b, def: 0, knobName: 'sub',
});
