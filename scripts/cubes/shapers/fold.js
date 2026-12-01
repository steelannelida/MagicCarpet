import { shaper } from './shaper.js';
import { svg } from '../lib.js';

export default shaper({
  name: 'Fold', synonyms: ['wavefolder', 'folder', 'foldback', 'distortion'],
  symbol: svg('<path d="M3 19 9 5l6 14 6-10"/>'),
  help: 'Wavefolder: scales W by the drive; anything beyond ±1 is reflected back into range. N adds to the drive in dB.',
  f: x => { const t = (((x + 1) % 4) + 4) % 4; return t < 2 ? t - 1 : 3 - t; },
});
