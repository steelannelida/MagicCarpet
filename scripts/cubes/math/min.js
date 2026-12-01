import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/min', name: 'Min', synonyms: ['minimum', 'smaller', 'limit', 'ceiling', 'clip'],
  symbol: svgText('min', 10),
  help: 'E = the smaller of W and N + knob. At the default ∞ it passes W through; lower the knob to cap the signal.',
  fn: Math.min, def: Infinity, knobName: 'cap',
});
