// Every cube has a playable example (help page): it loads, connects, and makes sound.
import { test, assert } from './harness.js';
import { CUBES } from '../scripts/cubes/index.js';
import { Engine } from '../scripts/engine/engine.js';
import { Project, topology, computeEdges } from '../scripts/model/project.js';
import { exampleFor } from '../scripts/model/examples.js';

const SILENT = new Set(['io/keyboard', 'io/audio-in', 'routing/insulator']);   // need a key, a microphone; block by design

test('examples: every cube has an example that plays', () => {
  const silent = [], broken = [];
  for (const def of CUBES) {
    try {
      const p = Project.fromJSON(exampleFor(def.type));
      if (!p.free) throw new Error('no project');
      const e = new Engine(48000); e.setTopology(topology(p, computeEdges(p)));
      let sum = 0;
      for (let b = 0; b < 48000 / 128; b++) { e.process(128, [], null); for (const x of e.outBus[0]) sum += x * x; }
      if (!(sum > 1e-6) && !SILENT.has(def.type)) silent.push(def.type);
      if (!Number.isFinite(sum)) broken.push(def.type + ' (non-finite)');
    } catch (err) { broken.push(def.type + ': ' + err.message); }
  }
  assert(!broken.length, 'broken: ' + broken.join('; '));
  assert(!silent.length, 'silent: ' + silent.join(', '));
});
