import { shaper } from './shaper.js';
import { svg } from '../lib.js';

export default shaper({
  name: 'Hardclip', synonyms: ['clip', 'clipper', 'limiter', 'distortion', 'clamp'],
  symbol: svg('<path d="M3 18 9 7h6l6 11"/>'),
  help: 'Hard clipper: scales W by the drive and clamps it to ±1. N adds to the drive in dB.',
  f: x => (x > 1 ? 1 : x < -1 ? -1 : x),
});
