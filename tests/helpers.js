// Run one cube offline with given input signals. Uses the real createRuntime/processCube.
import { BLOCK } from '../scripts/cubes/lib.js';
import { createRuntime, processCube, ZERO } from '../scripts/engine/engine.js';
import { newCube, portsOf, inputOf } from '../scripts/model/cube.js';

// opts: {w, h, knobs:[...], params:{}, on, inputs:{W0: Float64Array|fn(i,t)}, settings:{N0:{gain,enabled}}, n, sr, events:[[sample, data]]}
// returns {E:[Float64Array...], S:[...], c}
export function runCube(type, opts = {}) {
  const sr = opts.sr || 48000, n = opts.n || BLOCK * 8;
  const cube = newCube(type, { w: opts.w, h: opts.h, knobs: opts.knobs, params: opts.params, on: opts.on });
  if (opts.knobs) opts.knobs.forEach((v, i) => (cube.knobs[i] = v));
  const ports = portsOf(cube), inputs = {};
  ports.W.forEach((_, i) => (inputs['W' + i] = inputOf(cube, 'W' + i, ports)));
  ports.N.forEach((_, j) => (inputs['N' + j] = inputOf(cube, 'N' + j, ports)));
  Object.assign(inputs, opts.settings || {});
  const c = createRuntime({ ...cube, inputs }, sr);
  const ctx = { sr, inBus: opts.inBus || [], outBus: [new Float64Array(BLOCK), new Float64Array(BLOCK)], time: 0 };
  const E = c.E.map(() => new Float64Array(n)), S = c.S.map(() => new Float64Array(n));
  const out = [new Float64Array(n), new Float64Array(n)];
  const src = {};
  for (const [name, v] of Object.entries(opts.inputs || {})) src[name] = { v, buf: new Float64Array(BLOCK) };
  const events = (opts.events || []).slice().sort((a, b) => a[0] - b[0]);
  for (let t = 0; t < n; t += BLOCK) {
    const m = Math.min(BLOCK, n - t);
    for (const [name, s] of Object.entries(src)) {
      for (let i = 0; i < m; i++) s.buf[i] = typeof s.v === 'function' ? s.v(t + i, (t + i) / sr) : (s.v[t + i] || 0);
      if (name[0] === 'W') c.Wsrc[+name.slice(1)] = s.buf; else c.Nsrc[+name.slice(1)] = s.buf;
    }
    while (events.length && events[0][0] < t + m) c.events.push(events.shift()[1]);
    for (const b of ctx.outBus) b.fill(0);
    processCube(c, m, ctx);
    c.E.forEach((b, i) => E[i].set(b.subarray(0, m), t));
    c.S.forEach((b, j) => S[j].set(b.subarray(0, m), t));
    ctx.outBus.forEach((b, ch) => out[ch].set(b.subarray(0, m), t));
    ctx.time += m;
  }
  return { E, S, out, c };
}

// Constant signal helper and ramp generator (period in samples, (0,1], optional start offset).
export const constant = v => () => v;
export const ramp = (period, start = 0) => i => (i < start ? 0 : ((i - start) % period + 1) / period);
export { ZERO };
