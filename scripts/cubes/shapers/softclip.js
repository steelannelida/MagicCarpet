import { shaper } from './shaper.js';
import { svg } from '../lib.js';

export default shaper({
  name: 'Softclip', synonyms: ['tanh', 'saturation', 'saturate', 'distortion', 'overdrive'],
  symbol: svg('<path d="M3 19c6-1 6-2 9-7s3-6 9-7"/>'),
  help: 'Soft clipper: scales W by the drive and squashes it smoothly with tanh. N adds to the drive in dB.',
  f: Math.tanh,
});
