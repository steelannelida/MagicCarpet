import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/multiply', name: 'Multiply', synonyms: ['times', 'gain', 'scale', 'product', 'vca', '*'],
  symbol: svgText('×', 18),
  help: 'E = W × (N + knob). N starts disabled; the knob is a constant factor (1 = pass W through). Feed N to modulate amplitude.',
  fn: (a, b) => a * b, def: 1, knobName: 'by',
});
