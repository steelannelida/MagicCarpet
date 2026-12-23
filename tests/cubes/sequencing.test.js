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

test('sequencing/note: plays its pitch while N runs, passes W otherwise', () => {
  const r = runCube('sequencing/note', { knobs: [69], inputs: { W0: constant(0.25), N0: i => (i >= 100 && i < 900 ? (i - 99) / 800 : 0) }, n: 1024 });
  approx(r.E[0][50], 0.25, 1e-12, 'W passes before the step');
  approx(r.E[0][100], 440 / sr, 1e-12, 'first sample is one increment');
  approx(incOf(r.E[0], 500), 440 / sr, 1e-9, 'A4 increment');
  assert(r.E[0].slice(100, 900).every(v => v > 0 && v <= 1), 'wrapped in (0,1]');
  approx(r.E[0][950], 0.25, 1e-12, 'W passes after');
  approx(r.S[0][500], (500 - 99) / 800, 1e-12, 'N passes to S');
});

test('sequencing/note: stretched note keeps its phase across columns', () => {
  const N0 = i => (i < 400 ? (i + 1) / 400 : 0), N1 = i => (i >= 400 && i < 800 ? (i - 399) / 400 : 0);
  const r = runCube('sequencing/note', { w: 2, knobs: [60], inputs: { N0, N1 }, n: 800 });
  approx(incOf(r.E[0], 400), mtofLocal(60) / sr, 1e-9, 'no restart at the column change');
});
const mtofLocal = m => 440 * Math.pow(2, (m - 69) / 12);

test('sequencing/note: repeats restart the note and gate leaves gaps', () => {
  const r = runCube('sequencing/note', { knobs: [69], params: { repeats: 2, gate: 0.5 }, inputs: { N0: i => (i < 800 ? (i + 1) / 800 : 0) }, n: 800 });
  assert(r.E[0][100] > 0, 'first half of first repeat sounds');
  assert(r.E[0][300] === 0, 'gap in the second half of the first repeat');
  approx(r.E[0][400], 440 / sr, 1e-12, 'second repeat restarts');
});

test('sequencing/note: repeats split the whole stretched length', () => {
  // 2 columns of 300 samples, 3 repeats -> notes restart at 200 and 400 (not per column)
  const N0 = i => (i < 300 ? (i + 1) / 300 : 0), N1 = i => (i >= 300 && i < 600 ? (i - 299) / 300 : 0);
  const r = runCube('sequencing/note', { w: 2, knobs: [69], params: { repeats: 3 }, inputs: { N0, N1 }, n: 600 });
  approx(r.E[0][200], 440 / sr, 1e-12, 'second repeat at 1/3');
  approx(r.E[0][400], 440 / sr, 1e-12, 'third repeat at 2/3');
  approx(incOf(r.E[0], 300), 440 / sr, 1e-9, 'no restart at the column change');
});

test('sequencing/note: offset delays the start; repeats split the rest', () => {
  // 800 samples, offset 1/4: silent for 200, then 2 repeats of 300
  const r = runCube('sequencing/note', { knobs: [69], params: { repeats: 2, offset: 0.25 }, inputs: { W0: constant(0.3), N0: i => (i < 800 ? (i + 1) / 800 : 0) }, n: 800 });
  assert(r.E[0].slice(0, 199).every(v => v === 0), 'silent during the offset (not W)');
  approx(r.E[0][200], 440 / sr, 1e-12, 'starts after the offset');
  approx(r.E[0][500], 440 / sr, 1e-12, 'second repeat half-way through the rest');
});

test('sequencing/note: off is bypass', () => {
  const r = runCube('sequencing/note', { on: false, inputs: { W0: constant(0.3), N0: constant(0.5) } });
  approx(r.E[0][300], 0.3, 1e-12);
});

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

test('sequencing/ramp: K ramps over the run, W passes otherwise', () => {
  const N0 = i => (i >= 100 && i < 500 ? (i - 99) / 400 : 0);
  const r = runCube('sequencing/ramp', { knobs: [2], inputs: { W0: constant(0.3), N0 }, n: 600 });
  approx(r.E[0][50], 0.3, 1e-12, 'W passes before');
  approx(r.E[0][100], 2 / 400, 1e-12, 'first sample');
  approx(r.E[0][299], 1, 1e-9, 'first of two ramps ends');
  approx(r.E[0][499], 1, 1e-9, 'second ends');
  approx(r.E[0][550], 0.3, 1e-12, 'W passes after');
  approx(r.S[0][300], (300 - 99) / 400, 1e-12, 'N passes to S');
});

test('sequencing/ramp: position runs across columns', () => {
  const r = runCube('sequencing/ramp', { w: 2, knobs: [1], inputs: { N1: i => (i < 100 ? (i + 1) / 100 : 0) }, n: 128 });
  approx(r.E[0][49], (1 + 0.5) / 2, 1e-12, 'second column is the second half');
});

test('sequencing/rt: time since the run started times speed', () => {
  const N0 = i => (i >= 100 && i < 600 ? 0.5 : 0);
  const r = runCube('sequencing/rt', { knobs: [2], inputs: { W0: constant(7), N0 }, n: 1000 });
  approx(r.E[0][50], 7, 0, 'W passes');
  approx(r.E[0][100], 2 / 48000, 1e-12, 'first sample is speed/sr');
  approx(r.E[0][199], 100 * 2 / 48000, 1e-9, 'counts');
  approx(r.E[0][700], 7, 0, 'W after the run');
});

test('sequencing/rt: restarts when all N go 0 then some N turns on', () => {
  const N0 = i => (i < 200 || i >= 300 ? 0.5 : 0);
  const r = runCube('sequencing/rt', { knobs: [1], inputs: { N0 }, n: 600 });
  approx(r.E[0][299 + 1], 1 / 48000, 1e-12, 'restart');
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
  const notes = [{ t: 0, d: 0.5, p: 69, v: 0 }, { t: 1, d: 1, p: 81, v: 0 }];
  const r = runCube('sequencing/clip', { w: 2, params: { notes }, inputs: { W0: constant(0.25), ...col2 }, n: 1000 });
  approx(r.E[0][0], 440 / sr, 1e-12, 'first note starts at the first sample');
  approx(incOf(r.E[0], 100), 440 / sr, 1e-9, 'A4');
  assert(r.E[0][300] === 0, 'rest after half a column');
  approx(r.E[0][400], 880 / sr, 1e-12, 'second note restarts at column 1');
  approx(incOf(r.E[0], 600), 880 / sr, 1e-9, 'A5');
  approx(r.E[0][900], 0.25, 1e-12, 'W passes when the header has moved on');
});

test('sequencing/clip: each row is a voice; consecutive notes restart the phase', () => {
  const notes = [{ t: 0, d: 1, p: 69, v: 0 }, { t: 1, d: 1, p: 69, v: 0 }, { t: 0, d: 2, p: 57, v: 1 }];
  const r = runCube('sequencing/clip', { w: 2, h: 2, params: { notes }, inputs: col2, n: 800 });
  approx(r.E[0][400], 440 / sr, 1e-12, 'same pitch, new note: restart');
  approx(incOf(r.E[1], 400), 220 / sr, 1e-9, 'voice 1 holds A3 across the columns');
});

test('sequencing/clip: resizing cuts or pads the content on the right', async () => {
  const { newCube } = await import('../../scripts/model/cube.js');
  const { apply } = await import('../../scripts/model/commands.js');
  const { Project } = await import('../../scripts/model/project.js');
  const p = new Project(), c = newCube('sequencing/clip', { w: 4, params: { notes: [{ t: 0, d: 3, p: 60, v: 0 }, { t: 3, d: 1, p: 62, v: 0 }] } });
  p.cubes.set(c.id, c);
  const inv = apply(p, { op: 'resize', id: c.id, w: 2, h: 1 });
  assert(JSON.stringify(c.params.notes) === JSON.stringify([{ t: 0, d: 2, p: 60, v: 0 }]), 'cut: ' + JSON.stringify(c.params.notes));
  apply(p, inv);
  assert(p.cubes.get(c.id).params.notes.length === 2, 'undo restores the content');
});
