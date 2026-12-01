import { svgText } from '../lib.js';
import { binaryCube, OPS } from './util.js';

export default binaryCube({
  type: 'math/and', name: 'And', synonyms: ['both', 'gate', '&&', 'logic', 'min'],
  symbol: svgText('∧', 18),
  help: 'E = 1 if W > 0 and N + knob > 0, else 0. The knob defaults to 1 (true), so W alone decides until N is enabled.',
  fn: OPS.and, def: 1, knobName: 'with', control: true,
});
