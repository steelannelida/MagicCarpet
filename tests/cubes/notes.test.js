// Tests for the 'notes' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';
import { wrap01 } from "../../scripts/cubes/lib.js";

const sr = 48000;
const noteAt = (freq, a = 10) => i => (i < a ? 0 : wrap01((i - a + 1) * freq / sr));

test('notes/tomidi: A4 is 69, an octave up is 81, off is 0', () => {
  const r = runCube('notes/tomidi', { inputs: { W0: noteAt(440) }, n: 1000 });
  assert(r.E[0][5] === 0, '0 without a note');
  approx(r.E[0][10], 69, 1e-6, 'first sample uses the phase itself');
  approx(r.E[0][500], 69, 1e-6, 'steady');
  approx(runCube('notes/tomidi', { inputs: { W0: noteAt(880) }, n: 1000 }).E[0][700], 81, 1e-6, 'octave');
  approx(runCube('notes/tomidi', { inputs: { W0: noteAt(261.6255653) }, n: 1000 }).E[0][700], 60, 1e-5, 'middle C');
  assert(r.E[0].every(Number.isFinite), 'finite');
});

test('notes/tofreq: frequency in Hz while a note plays, 0 otherwise', () => {
  const r = runCube('notes/tofreq', { inputs: { W0: i => (i >= 10 && i < 800 ? wrap01((i - 9) * 440 / sr) : 0) }, n: 1000 });
  assert(r.E[0][5] === 0 && r.E[0][800] === 0, '0 outside the note');
  approx(r.E[0][10], 440, 1e-6, 'first sample');
  approx(r.E[0][300], 440, 1e-6, 'steady, across wraps');
});

// Build a note signal from a per-sample frequency function (0 = off).
const noteFrom = (freqAt, n) => { const a = new Float64Array(n); let ph = 0; for (let i = 0; i < n; i++) { const f = freqAt(i); ph = f > 0 ? wrap01(ph + f / sr) : 0; a[i] = ph; } return a; };
const incOf2 = (E, i) => { const d = E[i] - E[i - 1]; return d < 0 ? d + 1 : d; };

test('notes/glide: glides between pitches at the rate, jumps on a fresh note', () => {
  const W0 = noteFrom(i => (i >= 100 && i < 3000 ? (i < 1000 ? 440 : 880) : i >= 3500 && i < 4500 ? 220 : 0), 5000);
  const r = runCube('notes/glide', { knobs: [1200], inputs: { W0 }, n: 5000 });
  assert(r.E[0][50] === 0, '0 while off');
  approx(r.E[0][100], 440 / sr, 1e-12, 'a fresh note starts at its own pitch');
  approx(incOf2(r.E[0], 900), 440 / sr, 1e-9, 'steady pitch');
  approx(incOf2(r.E[0], 1100), 440 * Math.pow(2, (0.025 * 101) / 12) / sr, 1e-9, 'gliding up 1200 st/s');
  approx(incOf2(r.E[0], 2500), 880 / sr, 1e-9, 'arrived');
  assert(r.E[0][3200] === 0, '0 between notes');
  approx(r.E[0][3500], 220 / sr, 1e-12, 'new note jumps to its pitch and restarts the phase');
  assert(r.E[0].every(v => v >= 0 && v <= 1), 'in range');
  assert(runCube('notes/glide', { knobs: [1200], inputs: { W0 }, n: 5000, on: false }).E[0][1000] === W0[1000], 'off passes W');
});

test('notes/transpose: semitones and cents scale the increment, off is 0, restarts on a new note', () => {
  const W0 = noteFrom(i => (i >= 100 && i < 2000 ? 440 : i >= 2500 ? 330 : 0), 3000);
  const up = runCube('notes/transpose', { knobs: [12, 0], inputs: { W0 }, n: 3000 });
  assert(up.E[0][50] === 0 && up.E[0][2200] === 0, '0 while off');
  approx(up.E[0][100], 880 / sr, 1e-12, 'first sample is one shifted increment');
  approx(incOf2(up.E[0], 1000), 880 / sr, 1e-9, 'octave up doubles the increment');
  approx(up.E[0][2500], 660 / sr, 1e-12, 'restarts from the first increment');
  approx(incOf2(runCube('notes/transpose', { knobs: [-12, 0], inputs: { W0 }, n: 3000 }).E[0], 1000), 220 / sr, 1e-9, 'octave down');
  approx(incOf2(runCube('notes/transpose', { knobs: [7, 0], inputs: { W0 }, n: 3000 }).E[0], 1000), 440 * Math.pow(2, 7 / 12) / sr, 1e-9, 'fifth');
  approx(incOf2(runCube('notes/transpose', { knobs: [0, 100], inputs: { W0 }, n: 3000 }).E[0], 1000), 440 * Math.pow(2, 1 / 12) / sr, 1e-9, '100 cents = 1 semitone');
  approx(incOf2(runCube('notes/transpose', { knobs: [0, 0], inputs: { W0, N0: constant(12) }, n: 3000 }).E[0], 1000), 880 / sr, 1e-9, 'N0 adds semitones');
  assert(up.E[0].every(v => v >= 0 && v <= 1), 'in range');
  assert(runCube('notes/transpose', { knobs: [12, 0], inputs: { W0 }, n: 3000, on: false }).E[0][1000] === W0[1000], 'off passes W');
});

// a note at increment inc from sample a to b (first value = inc), else 0
const span = (a, b, inc) => i => (i >= a && i < b ? (((i - a) + 1) * inc) % 1 || 1 : 0);

test('notes/length: fixed lengthens and cuts notes; extend adds a tail', () => {
  const sr = 48000, len = 100 / sr;
  const short = runCube('notes/length', { knobs: [len], inputs: { W0: span(10, 30, 0.01) }, n: 512 });
  approx(short.E[0][10], 0.01, 1e-12, 'starts at first increment');
  assert(short.E[0][80] > 0, 'held past the end of W');
  approx(short.E[0][115], 0, 0, 'stops after length');
  const long = runCube('notes/length', { knobs: [len], inputs: { W0: span(10, 400, 0.01) }, n: 512 });
  approx(long.E[0][200], 0, 0, 'cut while W still holds');
  const ext = runCube('notes/length', { params: { mode: 'extend' }, knobs: [len], inputs: { W0: span(10, 200, 0.01) }, n: 512 });
  assert(ext.E[0][250] > 0, 'tail');
  approx(ext.E[0][320], 0, 0, 'tail ends');
  approx(ext.E[0][250] - ext.E[0][249], 0.01, 1e-9, 'tail keeps the pitch');
});

test('notes/legato: holds the last pitch through silence without restarting', () => {
  const W = i => (i < 10 ? 0 : i < 100 ? span(10, 100, 0.01)(i) : i < 200 ? 0 : span(200, 400, 0.02)(i));
  const r = runCube('notes/legato', { inputs: { W0: W }, n: 400 });
  approx(r.E[0][5], 0, 0, 'silent before the first note');
  let d = r.E[0][150] - r.E[0][149]; if (d < 0) d += 1;
  approx(d, 0.01, 1e-9, 'holds pitch in the gap');
  d = r.E[0][201] - r.E[0][200]; if (d < 0) d += 1;
  approx(d, 0.02, 1e-9, 'new pitch');
  let j = r.E[0][200] - r.E[0][199]; if (j < 0) j += 1;
  approx(j, 0.02, 1e-9, 'no restart: phase continues');
});
