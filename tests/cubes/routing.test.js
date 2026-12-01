// Tests for the 'routing' cubes.
import { test, assert, approx, eqArr, finiteAll } from '../harness.js';
import { runCube, constant, ramp } from '../helpers.js';
import { REGISTRY } from "../../scripts/cubes/index.js";

const route = (params, extra = {}) => runCube('routing/through', { params, inputs: { W0: constant(1), N0: constant(2) }, n: 256, ...extra });
const P = (we, ws, ne, ns) => ({ we, ws, ne, ns });

test('routing/through: each route, summed when two feed one output', () => {
  const cases = [[P(1, 0, 0, 0), 1, 0], [P(0, 0, 0, 1), 0, 2], [P(0, 1, 0, 0), 0, 1], [P(0, 0, 1, 0), 2, 0], [P(1, 0, 0, 1), 1, 2],
    [P(0, 1, 1, 0), 2, 1], [P(1, 1, 0, 0), 1, 1], [P(0, 0, 1, 1), 2, 2], [P(1, 0, 1, 0), 3, 0], [P(0, 1, 0, 1), 0, 3]];
  for (const [p, e, s] of cases) {
    const r = route(p);
    approx(r.E[0][100], e, 1e-12, 'E ' + JSON.stringify(p)); approx(r.S[0][100], s, 1e-12, 'S ' + JSON.stringify(p));
  }
});

test('routing/through: off breaks all connections; variants are well formed', () => {
  const r = route(P(1, 1, 1, 1), { on: false });
  assert(r.E[0].every(v => v === 0) && r.S[0].every(v => v === 0), 'off outputs 0');
  const def = REGISTRY['routing/through'];
  assert(def.variants.length === 10, '10 variants');
  for (const v of def.variants) assert(['we', 'ws', 'ne', 'ns'].every(k => typeof v.params[k] === 'boolean'), v.name + ' params');
  assert(typeof def.symbol === 'function' && def.symbol({ params: P(0, 1, 1, 0) }).includes('<svg'), 'symbol draws the routes');
});
