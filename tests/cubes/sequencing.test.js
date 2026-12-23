// Tests for the 'sequencing' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

test('sequencing/sequencer: cycle mode splits one ramp into equal steps', () => {
  const period = 800, r = runCube('sequencing/sequencer', { w: 4, params: { mode: 'cycle' }, inputs: { W0: ramp(period) }, n: 1600 });
  approx(r.S[0][150], 151 / 200, 1e-9, 'step 0 local');
  assert(r.S[1][150] === 0 && r.S[3][150] === 0, 'others silent');
  approx(r.S[2][450], (451 - 400) / 200, 1e-9, 'step 2 local');
  approx(r.S[3][799], 1, 1e-9, 'last step ends at 1');
  approx(r.E[0][450], 451 / 800, 1e-12, 'E passes W');
});

test('sequencing/sequencer: step mode plays one step per ramp and wraps', () => {
  const r = runCube('sequencing/sequencer', { w: 3, inputs: { W0: ramp(100) }, n: 400 });
  approx(r.S[0][49], 0.5, 1e-9, 'first ramp: step 0 gets the ramp');
  approx(r.S[1][149], 0.5, 1e-9, 'second ramp: step 1');
  approx(r.S[2][249], 0.5, 1e-9, 'third ramp: step 2');
  approx(r.S[0][349], 0.5, 1e-9, 'wraps to step 0');
  assert(r.S[1][49] === 0 && r.S[0][149] === 0, 'one at a time');
});

test('sequencing/sequencer: a ramp on N plays that step; solo silences the others', () => {
  const N1 = i => (i >= 20 && i < 40 ? 0.3 : 0);
  const r = runCube('sequencing/sequencer', { w: 3, inputs: { W0: ramp(100), N1 }, n: 100 });
  approx(r.S[1][30], 0.3, 1e-12, 'N passes to its step');
  assert(r.S[0][30] === 0, 'solo: step 0 silenced');
  approx(r.S[0][50], 0.51, 1e-9, 'back to normal');
  const m = runCube('sequencing/sequencer', { w: 3, params: { solo: false }, inputs: { W0: ramp(100), N1 }, n: 100 });
  assert(m.S[0][30] > 0 && m.S[1][30] === 0.3, 'without solo both play');
});

test('sequencing/sequencer: idle when W is 0, silent when off', () => {
  const r = runCube('sequencing/sequencer', { inputs: { W0: constant(0) } });
  for (const s of r.S) assert(s.every(v => v === 0), 'idle');
  const off = runCube('sequencing/sequencer', { on: false, inputs: { W0: ramp(400) } });
  for (const s of off.S) assert(s.every(v => v === 0), 'off');
});

const sr = 48000;
const incOf = (E, i) => { const d = E[i] - E[i - 1]; return d < 0 ? d + 1 : d; };

test('sequencing/triggered: step 0 first; next-switch waits for the restart', () => {
  const trig = i => (i >= 150 && i < 152 ? 1 : 0);   // trigger on N2 mid-run
  const r = runCube('sequencing/triggered', { w: 4, inputs: { W0: ramp(100), N2: trig }, n: 400 });
  approx(r.S[0][50], 51 / 100, 1e-12, 'step 0 plays');
  approx(r.S[0][199], 1, 1e-12, 'still step 0 until the restart');
  assert(r.S[2][199] === 0, 'step 2 not yet');
  approx(r.S[2][200], 1 / 100, 1e-12, 'step 2 from the restart');
  assert(r.S[0][250] === 0, 'step 0 silent');
  approx(r.E[0][250], 51 / 100, 1e-12, 'E = W');
});

test('sequencing/triggered: now switches immediately; idle when W is 0', () => {
  const r = runCube('sequencing/triggered', { w: 4, params: { sync: 'now' }, inputs: { W0: ramp(100), N1: i => (i === 150 ? 1 : 0) }, n: 300 });
  assert(r.S[0][149] > 0 && r.S[1][149] === 0, 'before');
  approx(r.S[1][150], 51 / 100, 1e-12, 'immediately');
  const z = runCube('sequencing/triggered', { inputs: { W0: constant(0) } });
  for (const s of z.S) assert(s.every(v => v === 0), 'idle');
  const off = runCube('sequencing/triggered', { on: false, inputs: { W0: ramp(100) } });
  for (const s of off.S) assert(s.every(v => v === 0), 'off');
});

test('envelopes/constant: value while N runs, W otherwise, any column', () => {
  const r = runCube('envelopes/constant', { knobs: [0.7], inputs: { W0: constant(0.25), N0: i => (i >= 100 && i < 300 ? 0.5 : 0) }, n: 512 });
  approx(r.E[0][50], 0.25, 1e-12, 'W passes before');
  approx(r.E[0][100], 0.7, 1e-12, 'value while N > 0');
  approx(r.E[0][299], 0.7, 1e-12, 'value to the end');
  approx(r.E[0][300], 0.25, 1e-12, 'W passes after');
  approx(r.S[0][150], 0.5, 1e-12, 'N passes to S');
  const m = runCube('envelopes/constant', { w: 3, knobs: [-0.4], inputs: { W0: constant(0.1), N2: i => (i >= 10 && i < 20 ? 1 : 0) }, n: 128 });
  approx(m.E[0][15], -0.4, 1e-12, 'third column plays');
  approx(m.E[0][25], 0.1, 1e-12, 'W otherwise');
  const o = runCube('envelopes/constant', { on: false, inputs: { W0: constant(0.3), N0: constant(0.5) } });
  approx(o.E[0][5], 0.3, 1e-12, 'off is bypass');
});

// Two columns of 400 samples each.
const col2 = { N0: i => (i < 400 ? (i + 1) / 400 : 0), N1: i => (i >= 400 && i < 800 ? (i - 399) / 400 : 0) };
test('sequencing/clip: plays its notes along the columns, rests between, W when not playing', () => {
  const notes = [{ t: 0, d: 0.5, p: 69 }, { t: 1, d: 1, p: 81 }];
  const r = runCube('sequencing/clip', { w: 2, params: { notes }, inputs: { W0: constant(0.25), ...col2 }, n: 1000 });
  approx(r.E[0][0], 440 / sr, 1e-12, 'first note starts at the first sample');
  approx(incOf(r.E[0], 100), 440 / sr, 1e-9, 'A4');
  assert(r.E[0][300] === 0, 'rest after half a column');
  approx(r.E[0][400], 880 / sr, 1e-12, 'second note restarts at column 1');
  approx(incOf(r.E[0], 600), 880 / sr, 1e-9, 'A5');
  approx(r.E[0][900], 0.25, 1e-12, 'W passes when the header has moved on');
});

test('sequencing/clip: one voice; consecutive notes restart the phase; a stretched note does not', () => {
  const r = runCube('sequencing/clip', { w: 2, params: { notes: [{ t: 0, d: 1, p: 69 }, { t: 1, d: 1, p: 69 }] }, inputs: col2, n: 800 });
  approx(r.E[0][400], 440 / sr, 1e-12, 'same pitch, new note: restart');
  const h = runCube('sequencing/clip', { w: 2, params: { notes: [{ t: 0, d: 2, p: 57 }] }, inputs: col2, n: 800 });
  approx(incOf(h.E[0], 400), 220 / sr, 1e-9, 'held across the columns');
});

test('sequencing/clip: the bend lane adds semitones; the transpose knob shifts everything', () => {
  const r = runCube('sequencing/clip', { w: 2, params: { notes: [{ t: 0, d: 2, p: 69 }], bend: [[0, 0], [1, 12]] }, inputs: col2, n: 800 });
  approx(incOf(r.E[0], 600), 880 / sr, 1e-9, 'bent up an octave after column 1');
  approx(incOf(r.E[0], 200), 440 * Math.pow(2, 12 * 201 / 400 / 12) / sr, 1e-9, 'half-way up the bend');
  const t = runCube('sequencing/clip', { knobs: [12], params: { notes: [{ t: 0, d: 1, p: 57 }] }, inputs: { N0: col2.N0 }, n: 400 });
  approx(incOf(t.E[0], 200), 440 / sr, 1e-9, 'transposed an octave');
});

test('sequencing/clip: the note variants split one column', async () => {
  const { REGISTRY } = await import('../../scripts/cubes/index.js');
  const v3 = REGISTRY['sequencing/clip'].variants.find(v => v.name === 'Note ×3');
  const r = runCube('sequencing/clip', { params: { notes: v3.params.notes }, inputs: { N0: i => (i < 600 ? (i + 1) / 600 : 0) }, n: 600 });
  approx(r.E[0][200], 440 * Math.pow(2, -9 / 12) / sr, 1e-9, 'second of three restarts at 1/3');
  approx(r.E[0][400], 440 * Math.pow(2, -9 / 12) / sr, 1e-9, 'third at 2/3');
});

test('sequencing/rampclip: each segment sends its curve; 0 between; W when not playing', () => {
  const segs = [{ t: 0, d: 0.5, pts: [[0, 0], [1, 1]] }, { t: 1, d: 1, pts: [[0, 0.5], [1, 0.5]] }];
  const r = runCube('sequencing/rampclip', { w: 2, params: { segs }, inputs: { W0: constant(0.3), ...col2 }, n: 1000 });
  approx(r.E[0][99], 0.5, 1e-9, 'half-way up the first segment');
  assert(r.E[0][300] === 0, 'gap');
  approx(r.E[0][600], 0.5, 1e-12, 'flat curve');
  approx(r.E[0][900], 0.3, 1e-12, 'W when not playing');
});

test('sequencing/timeclip: time from the start at the speed', () => {
  const segs = [{ t: 0, d: 1, start: 2, speed: 0.5 }, { t: 1, d: 1, start: 0.001, speed: -1 }];
  const r = runCube('sequencing/timeclip', { w: 2, params: { segs }, inputs: col2, n: 800 });
  approx(r.E[0][99], 2 + 0.5 * 100 / sr, 1e-12, 'start + speed × elapsed');
  approx(r.E[0][400], 0.001 - 1 / sr, 1e-12, 'restarts at the next segment');
  assert(r.E[0][500] === 0, 'running backwards past 0 is off');
});

test('sequencing/levelclip: straight lines between points', () => {
  const r = runCube('sequencing/levelclip', { w: 2, params: { points: [[0, -1], [1, 3]] }, inputs: { W0: constant(0.7), ...col2 }, n: 1000 });
  approx(r.E[0][199], 1, 1e-9, 'half-way');
  approx(r.E[0][600], 3, 1e-12, 'holds after the last point');
  approx(r.E[0][900], 0.7, 1e-12, 'W when not playing');
});

test('clips: armed, a clip passes W through and records a pass as a take', async () => {
  const { REGISTRY } = await import('../../scripts/cubes/index.js');
  const W0 = i => (i < 200 ? 0.2 : 0.6), N0 = i => (i < 512 ? (i + 1) / 512 : 0);
  const r = runCube('sequencing/levelclip', { knobs: [1], inputs: { W0, N0 }, n: 1024 });
  approx(r.E[0][100], 0.2, 1e-12, 'passes W while armed');
  const box = r.c.state.outbox || [];
  assert(box.length === 1 && box[0].type === 'take', 'one take after the pass ends: ' + JSON.stringify(box.map(m => m.type)));
  const patch = REGISTRY['sequencing/levelclip'].take({ ...r.c, sr: 48000 }, box[0].pts, 128);
  assert(patch.points.length >= 2 && patch.points.length <= 6, 'simplified: ' + JSON.stringify(patch.points));
  approx(patch.points[patch.points.length - 1][1], 0.6, 1e-9, 'ends at the recorded level');
});

test('clips: a recorded note pass becomes notes, split at silences and pitch jumps', async () => {
  const { REGISTRY } = await import('../../scripts/cubes/index.js');
  const def = REGISTRY['sequencing/clip'], c = { w: 4, params: { notes: [], bend: [] } };
  const pts = [];
  for (let k = 0; k < 64; k++) { const x = (k + 1) / 16; pts.push([x, x < 1 ? 60 : x < 2 ? 64 : x < 2.5 ? 0 : 67, k * 128]); }
  const { notes, bend } = def.take(c, pts, 128);
  assert(notes.length === 3, '3 notes: ' + JSON.stringify(notes));
  assert(notes[0].p === 60 && notes[1].p === 64 && notes[2].p === 67, 'pitches');
  approx(notes[1].t, 1, 0.07, 'second starts at column 1');
  assert(!bend.length, 'no bends for steady pitches');
});

test('sequencing/clip: resizing cuts or pads the content on the right', async () => {
  const { newCube } = await import('../../scripts/model/cube.js');
  const { apply } = await import('../../scripts/model/commands.js');
  const { Project } = await import('../../scripts/model/project.js');
  const p = new Project(), c = newCube('sequencing/clip', { w: 4, params: { notes: [{ t: 0, d: 3, p: 60 }, { t: 3, d: 1, p: 62 }] } });
  p.cubes.set(c.id, c);
  const inv = apply(p, { op: 'resize', id: c.id, w: 2, h: 1 });
  assert(JSON.stringify(c.params.notes) === JSON.stringify([{ t: 0, d: 2, p: 60 }]), 'cut: ' + JSON.stringify(c.params.notes));
  apply(p, inv);
  assert(p.cubes.get(c.id).params.notes.length === 2, 'undo restores the content');
});
