import { port, fill, isTrigger, svg } from '../lib.js';

// Multistep sequencer. step mode: each W ramp plays the next step (sent down its S); cycle mode: one W ramp runs
// through all steps. A ramp on N_k plays step k directly.
export default {
  type: 'sequencing/sequencer', name: 'Sequencer', category: 'sequencing',
  synonyms: ['step sequencer', 'multistep', 'steps', 'seq'],
  symbol: svg('<rect x="3" y="8" width="4" height="8"/><rect x="10" y="8" width="4" height="8"/><rect x="17" y="8" width="4" height="8"/><path d="M3 19h18"/>'),
  help: 'Plays its steps in turn, each sending a (0,1] ramp down its S while it plays. Step mode: each ramp on W (a beat) plays the next step. Cycle mode: one ramp on W runs through all the steps. '
    + 'A ramp on a step\'s N plays that step directly (and, with solo, silences the others). E passes W on. Resize to change the number of steps.',
  size: { w: 8, h: 1 }, resize: { w: [1, 32], h: [1, 1] },
  toggle: 'off = all steps silent, W passes to E',
  ports: c => ({ W: [port('ramp', { name: 'beat' })], N: fill(c.w, port('ramp', { name: 'play this step' })), E: [port('ramp', { name: 'beat' })], S: fill(c.w, port('ramp', { name: 'step' })) }),
  params: [
    { key: 'mode', name: 'mode', type: 'enum', def: 'step', options: [{ value: 'step', label: 'one step per ramp' }, { value: 'cycle', label: 'all steps per ramp' }] },
    { key: 'solo', name: 'N silences others', type: 'bool', def: true },
  ],
  variants: [
    { name: 'Sequencer', params: { mode: 'step' } },
    { name: 'Sequencer (cycle)', params: { mode: 'cycle' }, synonyms: ['bar', 'pattern'] },
  ],
  init: () => ({ step: 0, prev: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], w = c.w, cycle = c.params.mode === 'cycle', solo = c.params.solo;
    for (let i = 0; i < n; i++) {
      const x = W[i];
      let active = -1, local = 0;
      if (x > 0) {
        if (cycle) {
          const pos = Math.min(x, 1) * w;
          active = Math.min(w - 1, Math.ceil(pos) - 1); local = pos - active;
          if (active < 0) { active = 0; local = pos; }
        } else {
          if (st.prev <= 0) st.step = 0; else if (isTrigger(st.prev, x)) st.step = (st.step + 1) % w;
          active = st.step; local = x;
        }
      } else st.step = 0;
      st.prev = x;
      let any = false;
      for (let j = 0; j < w; j++) if (c.N[j][i] > 0) { any = true; break; }
      for (let j = 0; j < w; j++) {
        const v = c.N[j][i];
        c.S[j][i] = v > 0 ? v : any && solo ? 0 : j === active ? local : 0;
      }
      c.E[0][i] = x;
    }
  },
  bypass(c, n) {
    c.E[0].set(c.Wr[0].subarray(0, n));
    for (let j = 0; j < c.w; j++) c.S[j].fill(0, 0, n);
  },
  // Step number and the running step ramp as a bar along the bottom of each cell.
  draw(g, c, ui) {
    for (let j = 0; j < c.w; j++) {
      const r = ui.cell(j, 0), live = ui.live('S' + j), p = live ? live.last : 0;
      if (p > 0) { g.fillStyle = ui.hsl(ui.hue, 80, 55, 0.18); g.fillRect(r.x + 1, r.y + 1, r.s - 2, r.s - 2); }
      g.fillStyle = ui.hsl(ui.hue, 85, 60, p > 0 ? 0.9 : 0.25);
      g.fillRect(r.x + r.s * 0.08, r.y + r.s * 0.95, (r.s * 0.84) * (p > 0 ? p : 1), r.s * 0.03);
      if (j > 0 || c.w === 1) ui.text(String(j + 1), r.x + r.s * 0.1, r.y + r.s * 0.11, r.s * 0.1, ui.hsl(ui.hue, 50, p > 0 ? 90 : 55), 'left');
    }
  },
};
