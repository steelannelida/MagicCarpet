import { knob, clamp, svg } from '../lib.js';

export default {
  type: 'oscillators/square', name: 'Square', category: 'oscillators',
  synonyms: ['pulse', 'pwm', 'waveshaper', 'width'],
  symbol: svg('<path d="M3 18V6h9v12h9"/>'),
  help: 'Waveshaper: turns a phase on W into a pulse wave on E (+1 up to the width, then -1). N adds to the width for PWM. A phase of 0 gives 0.',
  ports: () => ({ W: ['note'], N: ['control'], E: ['audio'] }),
  knobs: () => [knob(0, 0, { name: 'width', min: 0, max: 1, def: 0.5, step: 0.01 })],
  process(c, n) {
    const W = c.W[0], N = c.N[0], E = c.E[0], k0 = c.k0[0], k1 = c.k[0];
    for (let i = 0; i < n; i++) {
      const x = W[i];
      E[i] = x === 0 ? 0 : x <= clamp(k0 + (k1 - k0) * (i / n) + N[i], 0, 1) ? 1 : -1;
    }
  },
};
