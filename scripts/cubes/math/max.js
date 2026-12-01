import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/max', name: 'Max', synonyms: ['maximum', 'larger', 'floor', 'limit', 'clip'],
  symbol: svgText('max', 10),
  help: 'E = the larger of W and N + knob. At the default -∞ it passes W through; raise the knob to set a floor under the signal.',
  fn: Math.max, def: -Infinity, knobName: 'floor',
});
