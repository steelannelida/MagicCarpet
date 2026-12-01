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
