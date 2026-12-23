import { test, assert, approx } from './harness.js';
import './fixtures.js';
import { Project, computeEdges, resolveTypes, topology, topoOrder } from '../scripts/model/project.js';
import { newCube, portsOf } from '../scripts/model/cube.js';
import { signature } from '../scripts/cubes/lib.js';
import { apply, History, isStructural } from '../scripts/model/commands.js';

const mk = (type, x, y, o = {}) => newCube(type, { x, y, ...o });
function project(...cubes) { const p = new Project(); for (const c of cubes) p.cubes.set(c.id, c); return p; }

test('model: edges between 1x1 neighbours', () => {
  const a = mk('test/const', 0, 0), b = mk('test/gain', 1, 0), d = mk('test/gain', 0, 1);
  const e = computeEdges(project(a, b, d));
  assert(e.some(x => x.from === a.id && x.out === 'E0' && x.to === b.id && x.inp === 'W0'), 'E->W');
  assert(e.some(x => x.from === a.id && x.out === 'S0' && x.to === d.id && x.inp === 'N0'), 'S->N');
  assert(e.length === 2, 'no other edges, got ' + e.length);
});

test('model: multi-cell cube ports map by row and column', () => {
  const w = mk('test/wide', 1, 0);                    // 3x2 at x=1..3, y=0..1
  const left = mk('test/const', 0, 1);                // feeds W1 of wide
  const below = mk('test/gain', 3, 2);                // under column 2 of wide
  const right = mk('test/gain', 4, 1);                // right of row 1
  const e = computeEdges(project(w, left, below, right));
  assert(e.some(x => x.from === left.id && x.to === w.id && x.inp === 'W1'), 'W1');
  assert(e.some(x => x.from === w.id && x.out === 'S2' && x.to === below.id && x.inp === 'N0'), 'S2 -> N0');
  assert(e.some(x => x.from === w.id && x.out === 'E1' && x.to === right.id && x.inp === 'W0'), 'E1 -> W0');
});

test('model: E only enters a cube at its leftmost column', () => {
  const w = mk('test/wide', 1, 0), above = mk('test/const', 2, -1);
  const e = computeEdges(project(w, above));
  assert(e.length === 1 && e[0].inp === 'N1', 'only the S->N1 edge');
});

test('model: occupancy and free()', () => {
  const p = project(mk('test/wide', 0, 0));
  assert(!p.free(2, 1, 1, 1), 'occupied');
  assert(p.free(3, 0, 1, 2), 'free');
  assert(p.free(0, 0, 3, 2, new Set([...p.cubes.keys()])), 'ignoring itself');
});

test('model: types follow inputs through same() and passthrough', () => {
  const a = mk('test/const', 0, 0), b = mk('test/gain', 1, 0), d = mk('test/gain', 1, 1);
  const p = project(a, b, d), t = resolveTypes(p);
  assert(t.get(b.id + ':E0') === 'level', 'same:W0 gives control, got ' + t.get(b.id + ':E0'));
  assert(t.get(d.id + ':E0') === 'level', 'unconnected same() uses fallback');
  assert(t.get(b.id + ':S0') === null, 'S passthrough with nothing above is null');
});

test('model: commands apply and undo', () => {
  const p = project(), h = new History();
  const c = mk('test/gain', 0, 0);
  const run = (label, cmd) => h.push(label, cmd, apply(p, cmd));
  run('add', { op: 'add', cube: c });
  run('knob', { op: 'setKnob', id: c.id, i: 0, value: 0.25 });
  run('move', { op: 'move', id: c.id, x: 5, y: 3 });
  run('input', { op: 'setInput', id: c.id, port: 'W0', enabled: false });
  assert(p.at(5, 3) && p.cubes.get(c.id).knobs[0] === 0.25, 'applied');
  h.undo(p); assert(p.cubes.get(c.id).inputs.W0.enabled === true, 'input undone');
  h.undo(p); assert(p.at(0, 0) && !p.at(5, 3), 'move undone');
  h.undo(p); approx(p.cubes.get(c.id).knobs[0], 1, 0, 'knob undone');
  h.undo(p); assert(p.cubes.size === 0, 'add undone');
  h.redo(p); h.redo(p); h.redo(p);
  assert(p.at(5, 3) && p.cubes.get(c.id).knobs[0] === 0.25, 'redone');
  assert(isStructural({ op: 'batch', cmds: [{ op: 'setKnob' }, { op: 'move' }] }) && !isStructural({ op: 'setKnob' }), 'structural');
});

test('model: resize keeps knobs and undo restores', () => {
  const p = project(), c = mk('test/wide', 0, 0);
  apply(p, { op: 'add', cube: c });
  const inv = apply(p, { op: 'resize', id: c.id, w: 5, h: 2 });
  assert(p.cubes.get(c.id).w === 5 && !p.free(4, 0, 1, 1), 'resized');
  apply(p, inv);
  assert(p.cubes.get(c.id).w === 3 && p.free(4, 0, 1, 1), 'restored');
});

test('model: JSON round trip', () => {
  const p = project(mk('test/const', 0, 0, { knobs: [0.75] }), mk('test/wide', 2, 2));
  p.name = 'x';
  const q = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert(q.name === 'x' && q.cubes.size === 2, 'cubes');
  assert(JSON.stringify(q.toJSON()) === JSON.stringify(p.toJSON()), 'identical');
});

test('model: topology table carries effective inputs', () => {
  const p = project(mk('test/gain', 0, 0));
  const t = topology(p);
  assert(t.cubes[0].inputs.W0.enabled === true && t.cubes[0].inputs.W0.gain === 1, 'defaults');
});

test('model: topoOrder puts producers first', () => {
  const o = topoOrder(['b', 'a', 'c'], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }]);
  assert(o.join() === 'a,b,c', o.join());
});

test('model: old time/multiply and time/divide load as time/ratio', () => {
  const o = { format: 'cubegrid', cubes: [
    { id: 'a', type: 'time/multiply', x: 0, y: 0, knobs: [3] },
    { id: 'b', type: 'time/divide', x: 1, y: 0, knobs: [4] },
  ] };
  const p = Project.fromJSON(o), a = p.cubes.get('a'), b = p.cubes.get('b');
  assert(a.type === 'time/ratio' && a.knobs.join() === '3,1', 'multiply 3 -> 3:1');
  assert(b.type === 'time/ratio' && b.knobs.join() === '1,4', 'divide 4 -> 1:4');
});

test('model: time/ratio with N:M params loads with N:M knobs', () => {
  const p = Project.fromJSON({ format: 'cubegrid', cubes: [{ id: 'a', type: 'time/ratio', x: 0, y: 0, knobs: [], params: { num: 1, den: 5 } }] });
  const a = p.cubes.get('a');
  assert(a.knobs.join() === '1,5' && !('num' in a.params) && !('den' in a.params), JSON.stringify(a));
});

test('model: empty cells conduct declared outputs right and down; crossings do not interfere', () => {
  const a = mk('test/const', 0, 0), b = mk('test/gain', 3, 0);            // E across 2 empty cells
  const up = mk('test/down', 1, -2), down = mk('test/gain', 1, 2);       // S crosses the row at (1,0)
  const e = computeEdges(project(a, b, up, down));
  assert(e.some(x => x.from === a.id && x.to === b.id && x.inp === 'W0' && x.gap === 2), 'a -> b across 2 cells');
  assert(e.some(x => x.from === up.id && x.to === down.id && x.inp === 'N0' && x.gap === 3), 'vertical across the row');
  assert(e.length === 2, 'nothing else: ' + e.length);
});

test('model: pass-through outputs reach only adjacent cubes', () => {
  const a = mk('test/const', 0, 0), g = mk('test/gain', 1, 0), far = mk('test/gain', 4, 0);
  const e = computeEdges(project(a, g, far));
  assert(e.some(x => x.from === g.id && x.to === far.id), 'declared same() output conducts');
  const q = mk('test/pass', 1, 0);
  const e2 = computeEdges(project(a, q, mk('test/gain', 4, 0)));
  assert(!e2.some(x => x.from === q.id), 'undeclared output does not cross empty cells');
});

test('model: insulators stop their axis and are transparent on the other', () => {
  const a = mk('test/const', 0, 0), b = mk('test/gain', 3, 0), ins = mk('routing/insulator', 1, 0, { params: { dir: 'h' } });
  const up = mk('test/down', 1, -1), down = mk('test/gain', 1, 2);
  const e = computeEdges(project(a, b, ins, up, down));
  assert(!e.some(x => x.from === a.id), 'horizontal blocked');
  assert(e.some(x => x.from === up.id && x.to === down.id), 'vertical passes the horizontal insulator');
  ins.params.dir = 'both';
  const e2 = computeEdges(project(a, b, ins, up, down));
  assert(e2.length === 0, 'both blocked');
});

test('model: version 1 projects get insulators so their connections stay', () => {
  const o = { format: 'cubegrid', version: 1, cubes: [
    { id: 'a', type: 'test/const', x: 0, y: 0 }, { id: 'b', type: 'test/gain', x: 3, y: 0 },
    { id: 'c', type: 'test/const', x: 0, y: 5 }, { id: 'd', type: 'test/gain', x: 1, y: 5 },
  ] };
  const p = Project.fromJSON(o), e = computeEdges(p);
  assert(!e.some(x => x.from === 'a'), 'no new connection a -> b');
  assert(e.some(x => x.from === 'c' && x.to === 'd'), 'adjacent connection kept');
  const ins = [...p.cubes.values()].filter(c => c.type === 'routing/insulator');
  assert(ins.length === 1 && ins[0].x === 1 && ins[0].y === 0 && ins[0].params.dir === 'h', JSON.stringify(ins));
  assert(Project.fromJSON(p.toJSON()).cubes.size === p.cubes.size, 'version 2 loads unchanged');
});

test('model: port signature in letter notation', () => {
  const sig = type => signature(portsOf(newCube(type)));
  assert(sig('routing/gain') === 'W*E*NL', 'gain, got ' + sig('routing/gain'));
  assert(sig('oscillators/square') === 'WOEANL', 'square, got ' + sig('oscillators/square'));
  assert(sig('envelopes/timer') === 'WTETNLSRT', 'timer, got ' + sig('envelopes/timer'));
  assert(sig('time/clock') === 'WTERNL', 'clock, got ' + sig('time/clock'));
  assert(sig('time/transport') === 'ET', 'transport, got ' + sig('time/transport'));
});

test('model: a transposed cube takes W from above and sends E down; edges name ports logically', () => {
  const src = mk('test/const', 0, 0), g = mk('test/gain', 0, 1, { tr: true }), below = mk('test/gain', 0, 2);
  const e = computeEdges(project(src, g, below));
  const into = e.find(x => x.to === g.id), out = e.find(x => x.from === g.id && x.to === below.id);
  assert(into && into.inp === 'W0' && into.ginp === 'N0', 'S of the source feeds logical W0: ' + JSON.stringify(into));
  assert(out && out.out === 'E0' && out.gout === 'S0', 'logical E0 leaves at the bottom: ' + JSON.stringify(out));
});

test('model: transpose mirrors positions and footprints, and is its own inverse', () => {
  const a = mk('test/wide', 2, 1), b = mk('test/const', 5, 1), p = project(a, b);   // wide is 3x2
  const cmd = { op: 'transpose', ids: [a.id, b.id], x: 2, y: 1 }, inv = apply(p, cmd);
  assert(a.x === 2 && a.y === 1 && a.w === 2 && a.h === 3 && a.tr, 'wide: ' + JSON.stringify([a.x, a.y, a.w, a.h, a.tr]));
  assert(b.x === 2 && b.y === 4 && b.tr, 'const moved down: ' + JSON.stringify([b.x, b.y]));
  assert(portsOf(a).W.length === 2 && portsOf(a).N.length === 3, 'logical ports keep the logical size');
  apply(p, inv);
  assert(a.x === 2 && a.y === 1 && a.w === 3 && a.h === 2 && !a.tr && b.x === 5 && b.y === 1 && !b.tr, 'undone');
});

test('model: topology gives the engine logical sizes', () => {
  const a = mk('test/wide', 0, 0, { tr: true });
  const t = topology(project(a));
  assert(t.cubes[0].w === a.h && t.cubes[0].h === a.w, 'logical size: ' + JSON.stringify([t.cubes[0].w, t.cubes[0].h]));
});

test('model: an insulator that is off blocks nothing', () => {
  const a = mk('test/const', 0, 0), ins = mk('routing/insulator', 1, 0), b = mk('test/gain', 3, 0), p = project(a, ins, b);
  assert(!computeEdges(p).some(e => e.from === a.id && e.to === b.id), 'on: blocked');
  ins.on = false; p.changed();
  assert(computeEdges(p).some(e => e.from === a.id && e.to === b.id), 'off: conducts');
});
