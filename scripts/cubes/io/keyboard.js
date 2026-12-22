import { port, knob, mtof, fmt, svg } from '../lib.js';

// Keyboard: monophonic, last-note priority. UI events {type:'on'|'off', note, vel} arrive in c.events.
export default {
  type: 'io/keyboard', name: 'Keyboard', category: 'io',
  synonyms: ['piano', 'keys', 'midi', 'play', 'computer keyboard', 'notes'],
  symbol: svg('<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M8 6v12M12 6v12M16 6v12"/><path d="M7 6v6h2V6M11 6v6h2V6M15 6v6h2V6" fill="currentColor"/>'),
  help: 'Press M (or the ⌨ button) to play it from the computer keyboard: A–; are white keys, W E T Y U O P black keys, Z/X octave, C/V velocity. '
    + 'E is a note at the pitch of the key held (the newest key wins), S is the gate with the key\'s velocity.',
  toggle: 'off = silent',
  ports: () => ({ E: [port('note')], S: [port('level')] }),
  knobs: () => [knob(0, 0, { name: 'transpose', min: -24, max: 24, def: 0, step: 1, scale: 'int', unit: 'st', fmt: v => (v > 0 ? '+' : '') + Math.round(v) })],
  init: () => ({ held: [], ph: 0, cur: null }),
  process(c, n) {
    const st = c.state, E = c.E[0], S = c.S[0];
    for (const e of c.events) {
      if (!e || typeof e.note !== 'number') continue;
      st.held = st.held.filter(h => h.note !== e.note);
      if (e.type === 'on') st.held.push({ note: e.note, vel: e.vel > 0 ? Math.min(e.vel, 1) : 0.8 });
    }
    const top = st.held[st.held.length - 1];
    if (top !== st.cur) { st.cur = top; st.ph = 0; }          // new note-on or fall back to an earlier key
    if (!top) { E.fill(0, 0, n); S.fill(0, 0, n); return; }
    const f = mtof(top.note + Math.round(c.k[0])) / c.sr;
    for (let i = 0; i < n; i++) { let p = st.ph + f; if (p > 1) p -= 1; st.ph = p; E[i] = p; }
    S.fill(top.vel, 0, n);
  },
  bypass(c, n) { c.state.held.length = 0; c.state.ph = 0; c.state.cur = null; c.E[0].fill(0, 0, n); c.S[0].fill(0, 0, n); },
};
