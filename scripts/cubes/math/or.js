import { svgText } from '../lib.js';
import { binaryCube, OPS } from './util.js';

export default binaryCube({
  type: 'math/or', name: 'Or', synonyms: ['either', 'merge', '||', 'logic'],
  symbol: svgText('∨', 18),
  help: 'E = 1 if W > 0 or N + knob > 0, else 0. The knob defaults to 0 (false), so W alone decides until N is enabled.',
  fn: OPS.or, def: 0, knobName: 'with', control: true,
});
