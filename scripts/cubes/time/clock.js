import { port, knob, clamp, wrap01, svg } from '../lib.js';

const JUMP = 0.05;   // seconds: a larger step of W (or a step back) is a seek, not playback

// Clock: beats from time. The beat position integrates the tempo while W runs smoothly; after a seek it is
// recomputed from W at the current tempo.
const BAR = c => c.params && c.params.out === 'bar';

export default {
  type: 'time/clock', name: 'Clock', category: 'time',
  synonyms: ['tempo', 'bpm', 'metronome', 'beat', 'bar', 'measure', 'meter'],
  symbol: c => svg('<circle cx="12" cy="13" r="8"/><path d="M12 13V8M12 13l3.5 2M9.5 3h5"/>' + (BAR(c) ? '<path d="M3 22h18" stroke-width="2.4"/>' : '')),
  help: 'Turns time on W (from a transport) into one ramp per beat on E, or one per bar, at the tempo set by the knob (beats per minute; N adds to it). Without time on W it stands still.',
  toggle: 'off = stopped',
  ports: c => ({ W: [port('time')], N: [port('level', { name: 'BPM' })], E: [port('ramp', { name: BAR(c) ? 'bar' : 'beat' })] }),
  params: [
    { key: 'out', name: 'one ramp per', type: 'enum', def: 'beat', options: [{ value: 'beat', label: 'beat' }, { value: 'bar', label: 'bar' }] },
    { key: 'beats', name: 'beats per bar', type: 'number', def: 4, min: 1, max: 16, step: 1 },
  ],
  variants: [
    { name: 'Clock', params: { out: 'beat' } },
    { name: 'Bar clock', params: { out: 'bar' }, synonyms: ['bar', 'measure'] },
  ],
  knobs: () => [knob(0, 0, { name: 'tempo', min: 20, max: 300, def: 120, step: 1, unit: 'BPM' })],
  init: () => ({ pos: 0, prev: 0 }),
  process(c, n) {
    const st = c.state, W = c.W[0], N = c.N[0], E = c.E[0], per = BAR(c) ? Math.max(1, Math.round(c.params.beats || 4)) : 1;
    for (let i = 0; i < n; i++) {
      const t = W[i];
      if (t <= 0) { st.pos = 0; E[i] = 0; st.prev = 0; continue; }
      const bps = clamp(c.k0[0] + (c.k[0] - c.k0[0]) * (i / n) + N[i], 1, 1000) / 60, d = t - st.prev;
      st.pos = st.prev <= 0 || d < 0 || d > JUMP ? t * bps : st.pos + d * bps;
      st.prev = t;
      E[i] = wrap01(st.pos / per);
    }
  },
  bypass(c, n) {
    c.state.pos = 0; c.state.prev = 0; c.E[0].fill(0, 0, n);
    c.S[0].set(c.Nr[0].subarray(0, n));
  },
};
