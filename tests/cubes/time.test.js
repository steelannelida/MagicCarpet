// Tests for the 'time' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';

const sr48 = 48000;
const secs = (start = 0) => i => (i < start ? 0 : (i - start + 1) / sr48);   // time from a transport

test('time/clock: one ramp per beat from time on W, or one per bar', () => {
  const r = runCube('time/clock', { knobs: [120], inputs: { W0: secs() }, n: 48000 });
  approx(r.E[0][0], 2 / sr48, 1e-12, 'first sample');
  let drops = 0;
  for (let i = 1; i < r.E[0].length; i++) { assert(r.E[0][i] > 0 && r.E[0][i] <= 1, 'in (0,1]'); if (r.E[0][i] < r.E[0][i - 1]) drops++; }
  assert(drops === 1 || drops === 2, 'two beats in a second, drops ' + drops);
  const bar = runCube('time/clock', { knobs: [120], params: { out: 'bar', beats: 4 }, inputs: { W0: secs() }, n: 24000 });
  approx(bar.E[0][23999], 0.25, 1e-9, 'one beat is a quarter bar');
  approx(runCube('time/clock', { knobs: [120], params: { out: 'bar', beats: 3 }, inputs: { W0: secs() }, n: 24000 }).E[0][23999], 1 / 3, 1e-9, '3 beats per bar');
});

test('time/clock: stands still without time; N adds BPM; follows a seek', () => {
  const still = runCube('time/clock', { n: 256 });
  assert(still.E[0].every(v => v === 0), 'no time: no ramp');
  const r = runCube('time/clock', { knobs: [60], inputs: { W0: secs(), N0: constant(60) }, n: 256 });
  approx(r.E[0][0], 2 / sr48, 1e-12, '60 + 60 BPM');
  const seek = runCube('time/clock', { knobs: [120], inputs: { W0: i => (i < 100 ? (i + 1) / sr48 : 1.25 + (i - 99) / sr48) }, n: 256 });
  approx(seek.E[0][100], wrapTo(2.5 + 2 / sr48), 1e-9, 'after the seek: beat position from W');
  const off = runCube('time/clock', { on: false, inputs: { W0: secs() }, n: 256 });
  assert(off.E[0].every(v => v === 0), 'off is 0');
});
const wrapTo = x => x - Math.ceil(x) + 1;

test('time/transport: plays, pauses, stops and seeks', () => {
  const play = runCube('time/transport', { knobs: [1], n: 256 });
  approx(play.E[0][0], 1 / sr48, 1e-12, 'first sample');
  approx(play.E[0][255], 256 / sr48, 1e-12, 'counts seconds');
  assert(runCube('time/transport', { knobs: [0], n: 256 }).E[0].every(v => v === 0), 'stopped is 0');
  const seek = runCube('time/transport', { knobs: [2], events: [[0, { type: 'seek', t: 3 }]], n: 256 });
  approx(seek.E[0][200], 3, 1e-12, 'paused at the seek position');
});

test('time/ratio: xK makes K faster ramps, 0 stays 0', () => {
  const r = runCube('time/ratio', { knobs: [3, 1], inputs: { W0: i => (i < 100 ? 0 : ((i - 100) % 600 + 1) / 600) }, n: 800 });
  assert(r.E[0].slice(0, 100).every(v => v === 0), 'off');
  approx(r.E[0][100], 3 / 600, 1e-12, 'first');
  approx(r.E[0][299], 1, 1e-9, 'one third through the ramp: 1');
  approx(r.E[0][300], 3 / 600, 1e-9, 'restarts');
  approx(r.E[0][699], 1, 1e-9, 'ends at 1');
});

test('time/ratio: divK counts restarts, resets on 0', () => {
  const W0 = i => (i < 400 ? (i % 100 + 1) / 100 : 0);
  const r = runCube('time/ratio', { knobs: [1, 4], inputs: { W0 }, n: 512 });
  approx(r.E[0][49], 0.5 / 4, 1e-12, 'bar start');
  approx(r.E[0][149], (1 + 0.5) / 4, 1e-12, 'second beat');
  approx(r.E[0][399], 1, 1e-12, 'end of the bar');
  assert(r.E[0][400] === 0, 'off');
  const q = runCube('time/ratio', { knobs: [1, 2], inputs: { W0: i => (i % 100 + 1) / 100 }, n: 400 });
  approx(q.E[0][199], 1, 1e-12, 'M = 2 wraps');
  approx(q.E[0][200], 0.01 / 2, 1e-12, 'count back to 0');
});

test('time/ratio: 3:2 is phase-locked over several input cycles, never 0 while running', () => {
  const P = 100, W0 = i => (i < 1000 ? (i % P + 1) / P : 0);
  const r = runCube('time/ratio', { knobs: [3, 2], inputs: { W0 }, n: 1100 });
  const E = r.E[0];
  for (let i = 0; i < 1000; i++) {
    assert(E[i] > 0 && E[i] <= 1, 'in (0,1] at ' + i);
    const pos = ((i % (2 * P)) + 1) / (2 * P) * 3;      // position within the 2-input-cycle bar, times 3
    const want = pos - Math.ceil(pos) + 1;
    approx(E[i], want, 1e-9, 'phase at ' + i);
  }
  let drops = 0;
  for (let i = 1; i < 200; i++) if (E[i] < E[i - 1]) drops++;
  assert(drops === 2, '3 ramps per 2 inputs (first restart at the bar start): ' + drops);
  assert(E.slice(1000).every(v => v === 0), 'reset on W = 0');
  const again = runCube('time/ratio', { knobs: [3, 2], inputs: { W0: i => (i < 50 ? (i % P + 1) / P : i < 60 ? 0 : ((i - 60) % P + 1) / P) }, n: 200 });
  approx(again.E[0][60], 3 / (2 * P), 1e-12, 'count restarts at 0 after W = 0');
});

test('time/rt2ramp: length is 1 on the ramp; wraps by default', () => {
  const r = runCube('time/rt2ramp', { knobs: [0.5], inputs: { W0: i => (i < 10 ? 0 : (i - 9) / 48000) }, n: 512 });
  assert(r.E[0][5] === 0, 'off');
  approx(r.E[0][19], 10 / 48000 / 0.5, 1e-9, 'ramp');
  const r2 = runCube('time/rt2ramp', { knobs: [0.001 * 20], inputs: { W0: i => (i + 1) / 48000 }, n: 1000 });
  assert(r2.E[0].every(v => v > 0 && v <= 1), 'in (0,1]');
  const at = range => runCube('time/rt2ramp', { params: { range }, knobs: [1], inputs: { W0: constant(1.25) }, n: 128 }).E[0][50];
  approx(at('continue'), 1.25, 1e-12, 'continue'); approx(at('clamp'), 1, 1e-12, 'clamp');
  approx(at('wrap'), 0.25, 1e-12, 'wrap'); approx(at('fold'), 0.75, 1e-12, 'fold');
});

test('time/ramp2rt: ramp value × length, with out-of-range modes', () => {
  const r = runCube('time/ramp2rt', { knobs: [2], inputs: { W0: i => (i < 10 ? 0 : 0.5) }, n: 128 });
  assert(r.E[0][5] === 0, 'off');
  approx(r.E[0][50], 1, 1e-12, 'half the ramp is half the length');
  const f = runCube('time/ramp2rt', { params: { range: 'fold' }, knobs: [2], inputs: { W0: constant(1.5) }, n: 128 });
  approx(f.E[0][50], 1, 1e-12, 'folded');
});

test('time/elapsed: seconds since W turned non-zero', () => {
  const r = runCube('time/elapsed', { inputs: { W0: i => (i >= 100 && i < 300 ? (i < 200 ? 0.5 : 0.8) : 0) }, n: 512 });
  assert(r.E[0][99] === 0, 'off');
  approx(r.E[0][100], 1 / 48000, 1e-12, 'first sample 1/sr');
  approx(r.E[0][299], 200 / 48000, 1e-12, 'level changes do not reset');
  assert(r.E[0][300] === 0, 'off again');
});

const noteHz = f => i => { const x = (i + 1) * f / 48000; return x - Math.ceil(x) + 1; };

test('time/note2rt: real speed at the root, double an octave up; tracking 0 ignores pitch', () => {
  const at = (m, root, track = 1) => runCube('time/note2rt', { params: { track }, knobs: [root], inputs: { W0: noteHz(440 * Math.pow(2, (m - 69) / 12)) }, n: 4800 });
  approx(at(60, 60).E[0][4799], 4800 / 48000, 1e-6, 'root: real time');
  approx(at(72, 60).E[0][4799], 2 * 4800 / 48000, 1e-4, 'octave up: twice as fast');
  approx(at(72, 60, 0).E[0][4799], 4800 / 48000, 1e-6, 'no tracking');
  approx(at(72, 60, 0.5).E[0][4799], Math.SQRT2 * 4800 / 48000, 1e-4, 'half tracking');
  const off = runCube('time/note2rt', { inputs: { W0: constant(0) }, n: 256 });
  assert(off.E[0].every(v => v === 0), 'off');
});

test('time/rt2note: real time gives the root; faster time a higher note unless tracking is 0', () => {
  const r = runCube('time/rt2note', { knobs: [69], inputs: { W0: i => (i < 5 ? 0 : (i - 4) / 48000) }, n: 512 });
  assert(r.E[0][3] === 0, 'off');
  approx(r.E[0][5], 440 / 48000, 1e-9, 'phase');
  assert(r.E[0].slice(5).every(v => v > 0 && v <= 1), 'in (0,1]');
  const inc = e => { const d = e[301] - e[300]; return d < 0 ? d + 1 : d; };
  approx(inc(runCube('time/rt2note', { knobs: [69], inputs: { W0: i => (i + 1) * 2 / 48000 } }).E[0]), 880 / 48000, 1e-9, 'double speed');
  approx(inc(runCube('time/rt2note', { params: { track: 0 }, knobs: [69], inputs: { W0: i => (i + 1) * 2 / 48000 } }).E[0]), 440 / 48000, 1e-9, 'no tracking');
});

test('time/offset, scale, reverse: shift, stretch and reverse time; 0 or below is off', () => {
  const W = i => (i < 10 ? 0 : 0.5);
  const one = (type, k, w = W) => runCube(type, { knobs: [k], inputs: { W0: w }, n: 128 }).E[0];
  approx(one('time/offset', 0.25)[50], 0.75, 1e-12, 'offset'); approx(one('time/offset', 0.25)[5], 0, 0, 'off stays off');
  approx(one('time/offset', -1)[50], 0, 0, 'negative result is off');
  approx(one('time/scale', 2)[50], 1, 1e-12, 'scale');
  approx(one('time/reverse', 2)[50], 1.5, 1e-12, 'reverse'); approx(one('time/reverse', 0.4)[50], 0, 0, 'past the start');
});

test('time/unwrap: adds the restart count to the ramp', () => {
  const r = runCube('time/unwrap', { inputs: { W0: i => (i < 300 ? (i % 100 + 1) / 100 : 0) }, n: 400 });
  approx(r.E[0][49], 0.5, 1e-12, 'first run');
  approx(r.E[0][149], 1.5, 1e-12, 'second run');
  approx(r.E[0][299], 3, 1e-12, 'third ends');
  assert(r.E[0][300] === 0, 'off');
});

test('time/rampmap: reshapes the ramp through the curve; 0 stays 0', () => {
  const r = runCube('time/rampmap', { params: { pts: [[0, 0], [0.5, 0.8], [1, 1]] }, inputs: { W0: i => (i < 10 ? 0 : 0.25) }, n: 128 });
  assert(r.E[0][5] === 0, 'off');
  approx(r.E[0][50], 0.4, 1e-12, 'eased');
});

test('time/timemap: maps time through the curve and runs on at the last slope', () => {
  const at = t => runCube('time/timemap', { params: { pts: [[0, 0], [1, 2], [2, 2.5]] }, inputs: { W0: constant(t) }, n: 128 }).E[0][50];
  approx(at(0.5), 1, 1e-12, 'first segment, double speed');
  approx(at(1.5), 2.25, 1e-12, 'second segment, half speed');
  approx(at(4), 3.5, 1e-12, 'past the end at the last slope');
  approx(runCube('time/timemap', { params: { pts: [[0, 1], [1, -1]] }, inputs: { W0: constant(0.75) }, n: 128 }).E[0][50], 0, 0, 'below 0 is off');
});
