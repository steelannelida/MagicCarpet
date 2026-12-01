import { shaper } from './shaper.js';
import { svg } from '../lib.js';

export default shaper({
  name: 'Softplus', synonyms: ['rectifier', 'relu', 'smooth rectifier', 'exp'],
  symbol: svg('<path d="M3 19c6 0 9-1 12-6s4-7 6-7"/>'),
  help: 'Smooth rectifier ln(1 + e^x) of W scaled by the drive: about 0 for negative input, about x for positive. N adds to the drive in dB.',
  f: x => Math.max(0, x) + Math.log1p(Math.exp(-Math.abs(x))),
});
