import { same, isTrigger, svg } from '../lib.js';

export default {
  type: 'utility/samplehold', name: 'Sample & hold', category: 'utility',
  synonyms: ['sample and hold', 's&h', 'track', 'hold', 'latch', 'random steps'],
  symbol: svg('<path d="M3 17h4V9h5v6h4V6h5"/><path d="M7 21v-3M12 21v-3M16 21v-3M21 21v-3" stroke-width="1.2" opacity=".6"/>'),
  help: 'Whenever a trigger arrives on N (a signal turns on or restarts), samples W and holds it on E until the next trigger. Starts at 0.',
  ports: () => ({ W: ['any'], N: ['any'], E: [same('W0')] }),
  init: () => ({ prev: 0, held: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0];
    for (let i = 0; i < n; i++) {
      if (isTrigger(st.prev, N[i])) st.held = W[i];
      st.prev = N[i]; E[i] = st.held;
    }
  },
};
