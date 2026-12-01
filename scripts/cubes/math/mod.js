import { svgText } from '../lib.js';
import { binaryCube, fmod } from './util.js';

export default binaryCube({
  type: 'math/mod', name: 'Modulo', synonyms: ['remainder', 'fract', 'fractional part', 'wrap', 'mod'],
  symbol: svgText('mod', 9),
  help: 'E = W mod m with m = N + knob, floored so it is never negative for positive m. With m = 1 it is the fractional part; m = 0 gives 0.',
  fn: fmod, def: 1, knobName: 'by',
});
