import { svgText } from '../lib.js';
import { binaryCube } from './util.js';

export default binaryCube({
  type: 'math/exp', name: 'Exponent', synonyms: ['exp', 'e^x', 'exponential', 'power of', 'antilog'],
  symbol: svgText('eˣ', 15),
  help: 'E = (N + knob) ^ W: the base is N + knob (default e) raised to W. Use base 2 or 10 to turn semitones or decibels into ratios.',
  fn: (a, b) => Math.pow(b, a), def: Math.E, knobName: 'base',
});
