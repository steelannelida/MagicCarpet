import { svgText } from '../lib.js';
import { binaryCube, OPS } from './util.js';

export default binaryCube({
  type: 'math/xor', name: 'Xor', synonyms: ['exclusive or', 'one of', 'logic', 'toggle'],
  symbol: svgText('⊕', 18),
  help: 'E = 1 if exactly one of W and N + knob is > 0, else 0. The knob defaults to 0 (false), so W alone decides until N is enabled.',
  fn: OPS.xor, def: 0, knobName: 'with', control: true,
});
