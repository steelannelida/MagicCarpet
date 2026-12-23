// A small playable patch for every cube (help page, library). DOM-free.
// The cube under test gets a source on W that suits its input type, a sequencer header above when it reads step
// ramps on N, and its output made audible: audio goes out as is, a note through a sine, and level, ramp or time
// values steer the pitch of a sine.
import { defOf, newCube, portsOf, knobsOf } from './cube.js';
import { FORMAT, VERSION } from './project.js';

export function exampleFor(type) {
  const def = defOf(type), cubes = [];
  let n = 0;
  const add = (t, x, y, o = {}) => {                              // knobs: a list, or {name: value}
    const named = o.knobs && !Array.isArray(o.knobs), c = newCube(t, { ...o, knobs: named ? undefined : o.knobs, id: 'x' + (++n), x, y });
    if (named) setKnobs(c, o.knobs);
    cubes.push(c); return c;
  };
  const setKnobs = (c, ks) => { const list = knobsOf(c); c.knobs = c.knobs.slice(); for (const [name, v] of Object.entries(ks)) { const i = list.findIndex(k => k.name === name); if (i >= 0) c.knobs[i] = v; } };
  const v = (def.variants || [])[0] || {};
  const target = o => add(type, o.x, o.y, { params: v.params, knobs: Array.isArray(v.knobs) ? v.knobs : undefined, ...(v.size || {}) });
  const header = (w, x = 4) => {                                   // transport → clock → 2:1 → sequencer at row 0; columns x.. play
    add('time/transport', 0, 0, { knobs: { run: 1 } });
    add('time/clock', 2, 0, { knobs: { tempo: 110 } });
    add('time/ratio', 3, 0, { knobs: [2, 1] });
    add('routing/insulator', 3, 1);                                // keeps the bar ramp out of row 1
    return add('sequencing/sequencer', x, 0, { w: Math.max(2, w) });
  };
  // the output made audible, from cell (x, y) on
  const sonify = (kind, x, y) => {
    if (kind === 'none') return;
    if (kind === 'audio') { add('routing/gain', x, y, { knobs: [-12] }); add('routing/broadcast', x + 1, y, { h: 2 }); add('io/out', x + 2, y, { h: 2 }); return; }
    if (kind === 'time') { add('time/rt2ramp', x++, y); kind = 'ramp'; }
    if (kind !== 'note') add('oscillators/oscillator', x++, y, { params: { mode: 'note' }, knobs: [48], inputs: { W0: { gain: 24, enabled: true } } });   // 0..1 → two octaves
    add('oscillators/sine', x, y);
    sonify('audio', x + 1, y);
  };
  const outKind = c => {
    const p = portsOf(c).E[0], t = p && p.type;
    if (!t) return 'pass';
    if (t.startsWith('same:')) return 'same';
    return t === 'any' ? 'level' : t;
  };
  // the source for W0 ending just left of x; returns the type it sends
  const source = (kind, x, y) => {
    if (kind === 'audio' || kind === 'any') { add('oscillators/oscillator', x - 2, y, { knobs: [110] }); add('oscillators/saw', x - 1, y); return 'audio'; }
    if (kind === 'note') { add('oscillators/oscillator', x - 1, y, { params: { mode: 'note' }, knobs: [57] }); return 'note'; }
    if (kind === 'time') { add('time/transport', x - 2, y, { knobs: { run: 1 } }); return 'time'; }
    if (kind === 'ramp') { add('time/transport', x - 3, y, { knobs: { run: 1 } }); add('time/clock', x - 1, y, { knobs: { tempo: 110 } }); return 'ramp'; }
    if (kind === 'level') { add('math/constant', x - 1, y, { knobs: [0.5] }); return 'level'; }
    return null;
  };

  const special = SPECIAL[type];
  if (special) special({ add, target, header, sonify });
  else {
    const probe = newCube(type, { params: v.params, ...(v.size || {}) }), ports = portsOf(probe);
    const steps = ports.N.some(p => p && p.type === 'ramp');
    const win = ports.W[0] && ports.W[0].type;
    let tx = 4, ty = 0, sent = null;
    if (def.category === 'envelopes') {
      // a timer restarted every beat (beat ramp × 1 s); a stage under its first phase, heard as pitch.
      // Insulators keep the clock's bar ramp out of the stage and the sustain column out of the sound.
      add('time/transport', 0, 0, { knobs: { run: 1 } }); add('time/clock', 2, 0, { knobs: { tempo: 60 } }); add('time/ramp2rt', 3, 0);
      add('routing/insulator', 3, 1); add('routing/insulator', 5, 1, { params: { dir: 'v' } });
      if (type === 'envelopes/timer') { target({ x: 4, y: 0 }); add('envelopes/linear', 4, 1); }
      else { add('envelopes/timer', 4, 0, { w: 2, knobs: [0.4] }); target({ x: 4, y: 1 }); }
      sonify('level', 6, 1);
    } else {
      if (steps) { header(probe.w); ty = 1; }
      else sent = win ? source(win, tx, ty) : null;
      const c = target({ x: tx, y: ty });
      let kind = outKind(c);
      if (kind === 'same') kind = sent || 'audio';
      if (kind === 'pass') kind = sent || 'none';
      sonify(kind, c.x + c.w, c.y);
    }
  }
  return { format: FORMAT, version: VERSION, name: `${def.name} example`, cubes };
}

const TURN_DOWN = { we: false, ws: true, ne: false, ns: false };
const SPECIAL = {
  // a slow sine sampled on every beat (the beat turns down onto N), heard as stepped pitch
  'utility/samplehold': ({ add, target, sonify }) => {
    add('time/transport', 0, 0, { knobs: { run: 1 } }); add('time/clock', 2, 0, { knobs: { tempo: 240 } }); add('routing/through', 3, 0, { params: TURN_DOWN });
    add('oscillators/oscillator', 1, 2, { knobs: [0.3] }); add('oscillators/sine', 2, 2);
    target({ x: 3, y: 2 }); sonify('level', 4, 2);
  },
  // the MIDI number (or frequency) drives an oscillator in note (or Hz) mode: the same pitch again
  'notes/tomidi': ({ add, target }) => { add('oscillators/oscillator', 0, 0, { params: { mode: 'note' }, knobs: [57] }); target({ x: 1, y: 0 }); add('oscillators/oscillator', 2, 0, { params: { mode: 'note' }, knobs: [0] }); add('oscillators/sine', 3, 0); add('routing/broadcast', 4, 0, { h: 2 }); add('io/out', 5, 0, { h: 2 }); },
  'notes/tofreq': ({ add, target }) => { add('oscillators/oscillator', 0, 0, { params: { mode: 'note' }, knobs: [57] }); target({ x: 1, y: 0 }); add('oscillators/oscillator', 2, 0, { knobs: [0.01] }); add('oscillators/sine', 3, 0); add('routing/broadcast', 4, 0, { h: 2 }); add('io/out', 5, 0, { h: 2 }); },
  // a tone on W, a slow triangle turning down onto N
  'routing/vca': ({ add, target, sonify }) => {
    add('oscillators/oscillator', 2, 0, { knobs: [1] }); add('oscillators/triangle', 3, 0); add('routing/through', 4, 0, { params: TURN_DOWN });
    add('oscillators/oscillator', 2, 1, { knobs: [110] }); add('oscillators/saw', 3, 1);
    target({ x: 4, y: 1 }); sonify('audio', 5, 1);
  },
  'io/out': ({ add, target }) => { add('oscillators/oscillator', 0, 0, { knobs: [220] }); add('oscillators/sine', 1, 0); add('routing/broadcast', 2, 0, { h: 2 }); target({ x: 3, y: 0 }); },
  'io/audio-in': ({ target, sonify }) => { target({ x: 0, y: 0 }); sonify('audio', 1, 0); },
  'io/keyboard': ({ target, sonify }) => { target({ x: 0, y: 0 }); sonify('note', 1, 0); },
  'routing/insulator': ({ add, target, sonify }) => { add('oscillators/oscillator', 0, 0, { knobs: [220] }); add('oscillators/sine', 1, 0); target({ x: 3, y: 0 }); sonify('audio', 5, 0); },
  'time/transport': ({ target, sonify }) => { target({ x: 0, y: 0 }); sonify('time', 2, 0); },
  'time/clock': ({ add, target, sonify }) => { add('time/transport', 0, 0, { knobs: { run: 1 } }); target({ x: 2, y: 0 }); sonify('ramp', 3, 0); },
  'sequencing/sequencer': ({ add, header, sonify }) => {
    header(4);
    [57, 60, 64, 67].forEach((p, j) => add('sequencing/clip', 4 + j, 1, { params: { notes: [{ t: 0, d: 0.75, p }] } }));
    sonify('note', 8, 1);
  },
  'sequencing/triggered': ({ add, target, sonify }) => {
    add('time/transport', 0, 0, { knobs: { run: 1 } }); add('time/clock', 2, 0, { knobs: { tempo: 110 } }); add('routing/insulator', 3, 1);
    target({ x: 4, y: 0 });
    [57, 60, 64, 67].forEach((p, j) => add('sequencing/clip', 4 + j, 1, { params: { notes: [{ t: 0, d: 0.5, p }, { t: 0.5, d: 0.5, p: p + 12 }] } }));
    sonify('note', 8, 1);
  },
};
