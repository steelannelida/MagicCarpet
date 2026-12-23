import { test, assert, approx } from './harness.js';
import './fixtures.js';
import { Engine } from '../scripts/engine/engine.js';
import { Project, topology } from '../scripts/model/project.js';
import { newCube } from '../scripts/model/cube.js';
import { runCube } from './helpers.js';

function engineFor(cubes) {
  const p = new Project(); for (const c of cubes) p.cubes.set(c.id, c);
  const e = new Engine(48000); e.setTopology(topology(p)); return { e, p };
}
const run = (e, blocks = 4) => { for (let b = 0; b < blocks; b++) e.process(128, [], null); };

test('engine: signal flows E->W in topological order', () => {
  const a = newCube('test/const', { x: 0, y: 0, knobs: [0.5] }), b = newCube('test/gain', { x: 1, y: 0, knobs: [2] });
  const { e } = engineFor([b, a]);                     // listed out of order on purpose
  run(e);
  approx(e.cubes.get(b.id).E[0][127], 1, 1e-9, 'const*gain');
});

test('engine: off cube passes W to E and N to S unattenuated', () => {
  const r = runCube('test/gain', { on: false, knobs: [0], inputs: { W0: () => 0.3, N0: () => 0.7 }, settings: { W0: { gain: 0.5, enabled: true } } });
  approx(r.E[0][500], 0.3, 1e-12, 'E=W raw');
  approx(r.S[0][500], 0.7, 1e-12, 'S=N raw');
});

test('engine: undeclared S passes N when on', () => {
  const r = runCube('test/gain', { inputs: { W0: () => 0.3, N0: () => 0.7 } });
  approx(r.S[0][500], 0.7, 1e-12);
});

test('engine: input attenuation and disabling', () => {
  const r = runCube('test/gain', { inputs: { W0: () => 1 }, settings: { W0: { gain: 0.25, enabled: true } } });
  approx(r.E[0][500], 0.25, 1e-12, 'gain');
  const d = runCube('test/gain', { inputs: { W0: () => 1 }, settings: { W0: { gain: 1, enabled: false } } });
  approx(d.E[0][500], 0, 1e-12, 'disabled');
});

test('engine: knob changes are smoothed, not jumped', () => {
  const a = newCube('test/const', { x: 0, y: 0, knobs: [0] });
  const { e } = engineFor([a]);
  run(e, 2);
  e.command({ op: 'setKnob', id: a.id, i: 0, value: 1 });
  run(e, 1);
  const v = e.cubes.get(a.id).E[0][0];
  assert(v > 0 && v < 1, 'partway after one block, got ' + v);
  run(e, 40);
  approx(e.cubes.get(a.id).E[0][0], 1, 1e-6, 'settles');
});

test('engine: state survives a topology swap', () => {
  const a = newCube('test/const', { x: 0, y: 0 });
  const { e, p } = engineFor([a]);
  const rt = e.cubes.get(a.id);
  p.cubes.get(a.id).x = 3; e.setTopology(topology(p));
  assert(e.cubes.get(a.id) === rt, 'same runtime object');
});

test('engine: stats per output port', () => {
  const a = newCube('test/const', { x: 0, y: 0, knobs: [-0.5] });
  const { e } = engineFor([a]);
  run(e);
  const s = e.takeStats();
  approx(s.pk[0], 0.5, 1e-6, 'peak'); approx(s.mn[0], -0.5, 1e-6, 'min'); approx(s.mx[0], -0.5, 1e-6, 'max');
});

test('engine: device output is clamped to ±1 and NaN-free', () => {
  const { e } = engineFor([newCube('test/loud', { x: 0, y: 0 })]);
  const out = [new Float32Array(128), new Float32Array(128)];
  e.process(128, [], out);
  approx(out[0][5], 1, 0, 'clamped'); approx(out[1][5], 0, 0, 'NaN -> 0');
});

test('engine: an armed clip under transport → clock → sequencer sends its takes through the stats outbox', () => {
  const cubes = [
    newCube('time/transport', { x: 0, y: 0, knobs: [1] }),
    newCube('time/clock', { x: 2, y: 0, knobs: [600, 4] }),           // 10 beats a second: a step every 0.1 s
    newCube('routing/insulator', { x: 3, y: 1 }),
    newCube('sequencing/sequencer', { x: 4, y: 0, w: 2 }),
    newCube('test/const', { x: 3, y: 2, knobs: [0.75] }),
    newCube('sequencing/levelclip', { x: 4, y: 1, w: 1, knobs: [1] }),
  ];
  cubes[4].y = 1; cubes[2].x = 2; cubes[2].y = 2;                     // the constant feeds the clip's W; the clock's bar row is insulated below
  const { e } = engineFor(cubes);
  run(e, 0.25 * 48000 / 128);                                          // 0.25 s: the clip's step played and ended
  const out = e.takeStats().out || [];
  assert(out.length >= 1 && out[0].type === 'take' && out[0].id === cubes[5].id, 'a take: ' + JSON.stringify(out.map(m => m.type)));
  approx(out[0].pts[0][1], 0.75, 1e-12, 'recorded W');
});

test('engine: a transposed cube processes its input from above and outputs below', () => {
  const a = newCube('test/const', { x: 0, y: 0, knobs: [0.5] }), b = newCube('routing/gain', { x: 1, y: 0, knobs: [6.0206], tr: true });
  a.x = 1; a.y = 0; b.y = 1;                                            // the const sits above the transposed gain
  const src = newCube('routing/through', { x: 1, y: 0, params: { we: false, ws: true, ne: false, ns: false } });
  const { e } = engineFor([newCube('test/const', { x: 0, y: 0, knobs: [0.5] }), src, b]);
  run(e);
  approx(e.cubes.get(b.id).E[0][127], 1, 1e-3, 'W (from above) × 2');
});
