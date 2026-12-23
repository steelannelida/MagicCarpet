import { port, knob, svg } from '../lib.js';

const STOP = 0, PLAY = 1, PAUSE = 2;
const runOf = c => Math.round((c.knobs && c.knobs[0]) || 0);
const clock = t => { const m = Math.floor(t / 60), s = t - 60 * m; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

// Transport: the start of a chain (transport → clock → sequencers). The run state is a hidden knob set by the
// buttons (saved with the project, not undoable); the position is engine state, moved by 'seek' events.
export default {
  type: 'time/transport', name: 'Transport', category: 'time',
  synonyms: ['play', 'stop', 'pause', 'song position', 'timeline', 'start', 'track time'],
  symbol: svg('<path d="M4 6v12l8-6z" fill="currentColor"/><path d="M15 6v12M20 6v12"/>'),
  help: 'Track time: E is the seconds since the start while playing, held while paused, 0 when stopped. ▶/❚❚ plays and pauses, ■ stops and rewinds; drag the time sideways to move the position. Feed it to a clock.',
  size: { w: 2, h: 1 },
  toggle: 'off = stopped',
  ports: () => ({ E: [port('time')] }),
  knobs: () => [knob(0, 0, { name: 'run', min: 0, max: 2, def: STOP, step: 1, scale: 'int', ui: 'none' })],
  buttons: c => [
    { name: runOf(c) === PLAY ? 'pause' : 'play', cell: [0, 0], rect: [0.05, 0.25, 0.5, 0.9], knob: 0, value: runOf(c) === PLAY ? PAUSE : PLAY },
    { name: 'stop', cell: [0, 0], rect: [0.5, 0.25, 0.95, 0.9], knob: 0, value: STOP, event: { type: 'seek', t: 0 } },
    { name: 'position', cell: [1, 0], rect: [0, 0.25, 1, 0.9], scrub: { port: 'E0', perCell: 1 }, knob: 0, value: runOf(c) === STOP ? PAUSE : runOf(c) },
  ],
  init: () => ({ t: 0 }),
  process(c, n) {
    const st = c.state, E = c.E[0], run = Math.round(c.k[0]), dt = 1 / c.sr;
    for (const e of c.events) if (e.type === 'seek') st.t = Math.max(0, +e.t || 0);
    if (run === STOP) st.t = 0;
    for (let i = 0; i < n; i++) {
      if (run === PLAY) st.t += dt;
      E[i] = st.t;
    }
  },
  bypass(c, n) { c.state.t = 0; c.E[0].fill(0, 0, n); },
  draw(g, c, ui) {
    const a = ui.cell(0, 0), b = ui.cell(1, 0), s = a.s, run = runOf(c), col = ui.hsl(ui.hue, 45, c.on ? 72 : 45, ui.dim);
    const on = ui.hsl(ui.hue, 70, 62, ui.dim);
    const cy = a.y + s * 0.575, r = s * 0.15;
    g.fillStyle = run === PLAY ? on : col;
    g.beginPath();
    if (run === PLAY) { g.rect(a.x + s * 0.2, cy - r, r * 0.6, 2 * r); g.rect(a.x + s * 0.2 + r, cy - r, r * 0.6, 2 * r); }
    else { g.moveTo(a.x + s * 0.18, cy - r); g.lineTo(a.x + s * 0.18 + 1.7 * r, cy); g.lineTo(a.x + s * 0.18, cy + r); g.closePath(); }
    g.fill();
    g.fillStyle = run === STOP ? on : col;
    g.fillRect(a.x + s * 0.6, cy - r * 0.85, 1.7 * r, 1.7 * r);
    const l = ui.live('E0'), t = l ? l.last : 0;
    ui.fitText(clock(t), b.x + s / 2, cy, s * 0.17, s * 0.9, run === PLAY ? on : col);
  },
};
