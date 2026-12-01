import { knob, same, fmt, svg } from '../lib.js';
import { cutoffAt, moving, flush } from './util.js';

export default {
  type: 'filters/onepole', name: 'Onepole', category: 'filters',
  synonyms: ['one pole', '1-pole', 'lowpass', 'highpass', 'lp', 'hp', 'tone', 'smooth', 'slew'],
  symbol: c => svg(c && c.params && c.params.mode === 'highpass' ? '<path d="M3 19c6 0 8-1 11-7s4-7 7-7"/>' : '<path d="M3 6c6 0 9 0 12 5s4 8 6 8"/>'),
  help: 'Gentle 6 dB/octave filter, low-pass or high-pass. Cutoff knob; N adds octaves to the cutoff.',
  params: [{ key: 'mode', name: 'mode', type: 'enum', def: 'lowpass', options: [{ value: 'lowpass', label: 'lowpass' }, { value: 'highpass', label: 'highpass' }] }],
  variants: [
    { name: 'Lowpass 1-pole', params: { mode: 'lowpass' }, synonyms: ['lowpass', 'lp', 'smooth'] },
    { name: 'Highpass 1-pole', params: { mode: 'highpass' }, synonyms: ['highpass', 'hp'] },
  ],
  ports: () => ({ W: ['any'], N: ['control'], E: [same('W0', 'audio')] }),
  knobs: () => [knob(0, 0, { name: 'cutoff', unit: 'Hz', min: 10, max: 20000, def: 1000, step: 1, scale: 'log', fmt: fmt.hz })],
  init: () => ({ s: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], hp = c.params.mode === 'highpass';
    const dyn = c.Nc[0] || moving(c), pi = Math.PI / c.sr;
    let G = 0;
    if (!dyn) { const g = Math.tan(pi * cutoffAt(c, 0, n, N)); G = g / (1 + g); }
    let s = st.s;
    for (let i = 0; i < n; i++) {
      if (dyn) { const g = Math.tan(pi * cutoffAt(c, i, n, N)); G = g / (1 + g); }
      const x = W[i], v = (x - s) * G, lp = v + s;
      s = lp + v;
      E[i] = hp ? x - lp : lp;
    }
    st.s = s === s && Math.abs(s) < 1e9 ? flush(s) : 0;
  },
};
