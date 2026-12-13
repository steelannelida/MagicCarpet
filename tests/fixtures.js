// Test-only cube types, registered into the real registry so model and engine tests are independent of the library.
import { REGISTRY } from '../scripts/cubes/index.js';
import { port, same, knob, svgText } from '../scripts/cubes/lib.js';

const base = { category: 'math', help: 'test cube', symbol: svgText('T') };
// E = W * knob; S undeclared (passes N).
REGISTRY['test/gain'] = { ...base, type: 'test/gain', name: 'Test gain',
  ports: () => ({ W: ['any'], E: [same('W0')] }),
  knobs: () => [knob(0, 0, { name: 'gain', min: 0, max: 2, def: 1 })],
  process(c, n) { for (let i = 0; i < n; i++) c.E[0][i] = c.W[0][i] * c.k[0]; } };
// Constant source: E = knob.
REGISTRY['test/const'] = { ...base, type: 'test/const', name: 'Test const',
  ports: () => ({ E: ['control'] }),
  knobs: () => [knob(0, 0, { name: 'value', min: -1, max: 1, def: 0.5 })],
  process(c, n) { c.E[0].fill(c.k[0], 0, n); } };
// A wide cube with per-column ports: S_j = N_j + j, E0 = W0.
REGISTRY['test/wide'] = { ...base, type: 'test/wide', name: 'Test wide', size: { w: 3, h: 2 }, resize: { w: [1, 8], h: [1, 4] },
  ports: c => ({ W: ['any'], E: ['any'], S: Array.from({ length: c.w }, () => 'control') }),
  process(c, n) { for (let j = 0; j < c.w; j++) for (let i = 0; i < n; i++) c.S[j][i] = c.N[j][i] + j; c.E[0].set(c.W[0].subarray(0, n)); } };
// Writes 3 to the left output bus and NaN to the right, to test the device clamp.
REGISTRY['test/loud'] = { ...base, type: 'test/loud', name: 'Test loud',
  process(c, n, ctx) { for (let i = 0; i < n; i++) { ctx.outBus[0][i] += 3; ctx.outBus[1][i] = NaN; } } };

// Only pass-through outputs (no declared E): E0 = W0.
REGISTRY['test/pass'] = { ...base, type: 'test/pass', name: 'Test pass', ports: () => ({ W: ['any'] }) };
// A source with a declared S: S0 = 1.
REGISTRY['test/down'] = { ...base, type: 'test/down', name: 'Test down', ports: () => ({ S: ['control'] }), process(c, n) { c.S[0].fill(1, 0, n); } };
