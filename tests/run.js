import { TESTS } from './harness.js';
import './model.test.js';
import './engine.test.js';
import './examples.test.js';
import './cubes/sequencing.test.js';
import './cubes/time.test.js';
import './cubes/oscillators.test.js';
import './cubes/shapers.test.js';
import './cubes/filters.test.js';
import './cubes/envelopes.test.js';
import './cubes/utility.test.js';
import './cubes/notes.test.js';
import './cubes/math.test.js';
import './cubes/routing.test.js';
import './cubes/io.test.js';
import { CUBES } from '../scripts/cubes/index.js';
import { runCube } from './helpers.js';

// Generic checks for every registered cube: it runs on and off, with and without inputs, without NaN.
for (const def of CUBES) {
  TESTS.push({ name: `generic: ${def.type} runs without NaN`, fn: () => {
    const noise = i => Math.sin(i * 0.37) * 0.9 + 0.05;
    for (const on of [true, false]) {
      const W = {}; for (let i = 0; i < 4; i++) { W['W' + i] = noise; W['N' + i] = i => ((i % 300) + 1) / 300; }
      const r = runCube(def.type, { on, inputs: W, n: 2048 });
      for (const b of [...r.E, ...r.S]) for (let i = 0; i < b.length; i++) if (!Number.isFinite(b[i])) throw new Error(`non-finite output (on=${on}) at ${i}`);
    }
  } });
  TESTS.push({ name: `generic: ${def.type} has the spec fields`, fn: () => {
    for (const k of ['type', 'name', 'category', 'help', 'symbol', 'process']) if (!def[k]) throw new Error('missing ' + k);
  } });
}

const out = [];
let fails = 0;
for (const t of TESTS) {
  try { await t.fn(); out.push('ok   ' + t.name); }
  catch (e) { fails++; out.push('FAIL ' + t.name + '\n     ' + (e && e.message)); }
}
out.push(`\n${TESTS.length - fails}/${TESTS.length} passed`);
out.push(fails ? 'RESULT: FAIL' : 'RESULT: PASS');
document.getElementById('out').textContent = out.join('\n');
document.title = fails ? 'FAIL' : 'PASS';
