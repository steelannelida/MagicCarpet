import { shaper } from './shaper.js';
import { svg } from '../lib.js';

export default shaper({
  name: 'Wrap', synonyms: ['wraparound', 'wavewarping', 'warp', 'modulo', 'distortion'],
  symbol: svg('<path d="M3 18 10 6v12l7-12"/><path d="M17 18l4-6"/>'),
  help: 'Wraparound: scales W by the drive; values that leave ±1 jump to the opposite side. N adds to the drive in dB.',
  f: x => ((((x + 1) % 2) + 2) % 2) - 1,
});
