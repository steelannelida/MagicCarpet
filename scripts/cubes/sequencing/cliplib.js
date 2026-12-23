// Shared by the clip cubes (note, ramp, time and level clips) and their editor. Not a cube: no default export.
// A clip sits under a sequencer: its columns read the step ramps on N, so its position is `j + N_j` for the first
// column j with N_j > 0 (in columns from its left edge), or -1 when none of its steps plays. Content is timed in
// columns. DOM-free: the engine imports it.
import { knob, fill } from '../lib.js';

export const pos = (c, i) => { for (let j = 0; j < c.w; j++) { const x = c.N[j][i]; if (x > 0) return j + x; } return -1; };

// Linear interpolation through breakpoints [[x, y], ...] sorted by x; constant beyond the ends; 0 when empty.
export function interp(pts, x) {
  const n = pts.length;
  if (!n) return 0;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
  const [x0, y0] = pts[a], [x1, y1] = pts[b];
  return x1 > x0 ? y0 + (y1 - y0) * (x - x0) / (x1 - x0) : y1;
}

// Timed items {t, d, ...}: keep what starts inside [a, b), cut at b, shift so a becomes 0.
export const sliceItems = (items, a, b) => items.filter(n => n.t >= a && n.t < b).map(n => ({ ...n, t: +(n.t - a).toFixed(6), d: +Math.min(n.d, b - n.t).toFixed(6) }));
export const sortItems = items => items.slice().sort((p, q) => p.t - q.t);
// The item playing at a position: t < pos <= t + d (the later one when they overlap).
export function itemAt(items, p) { let hit = null; for (const n of items) { if (n.t >= p) break; if (p <= n.t + n.d) hit = n; } return hit; }
// Breakpoints inside [a, b], shifted so a becomes 0; the values at the cut edges are kept as points.
export function slicePoints(pts, a, b) {
  if (!pts.length) return [];
  const inside = pts.filter(([x]) => x > a && x < b).map(([x, y]) => [+(x - a).toFixed(6), y]);
  return [[0, interp(pts, a)], ...inside, [+(b - a).toFixed(6), interp(pts, b)]];
}

// Ramer–Douglas–Peucker: the fewest points [[x, y]...] that stay within tol of the line through them.
export function simplify(pts, tol) {
  if (pts.length <= 2) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [x0, y0] = pts[a], [x1, y1] = pts[b];
    let worst = -1, at = -1;
    for (let k = a + 1; k < b; k++) {
      const [x, y] = pts[k], e = Math.abs(y - (x1 > x0 ? y0 + (y1 - y0) * (x - x0) / (x1 - x0) : y0));
      if (e > worst) { worst = e; at = k; }
    }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, k) => keep[k]).map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);
}

// Overdub: new items only where the old content has a gap.
export const overdubItems = (old, fresh) => sortItems([...old, ...fresh.filter(n => !old.some(o => n.t < o.t + o.d && o.t < n.t + n.d))]);

// ---- recording (engine side). An armed clip passes W to E and, while its steps play, samples W once per block.
// A pass ends when the steps stop or jump back; the samples go to the UI through the engine's outbox.
export const ARM = 'arm';
export const armKnob = () => knob(0, 0, { name: ARM, min: 0, max: 1, def: 0, step: 1, scale: 'int', ui: 'none' });
export const armButton = (c, i) => ({ name: 'record', cell: [0, 0], rect: [0, 0.78, 0.24, 1], knob: i, value: (c.knobs && c.knobs[i]) >= 0.5 ? 0 : 1 });
// value(c, i): the sample to record at block sample i; returns false when the clip should not pass W (not armed).
export function record(c, n, k, value) {
  const st = c.state, armed = c.k[k] >= 0.5;
  if (!armed) { if (st.rec) endPass(c); return false; }
  for (let v = 0; v < c.h; v++) c.E[v].set(c.Wr[v].subarray(0, n));
  const p = pos(c, n - 1);
  if (p < 0 || (st.rec && p < st.recLast - 0.5)) endPass(c);
  if (p >= 0) {
    if (!st.rec) { st.rec = []; st.recT = 0; }
    st.rec.push([+p.toFixed(5), value(c, n - 1), st.recT]);
    st.recLast = p;
  }
  if (st.rec) st.recT += n;
  return true;
}
function endPass(c) {
  const st = c.state;
  if (st.rec && st.rec.length > 1) (st.outbox || (st.outbox = [])).push({ type: 'take', id: c.id, sr: c.sr, block: 128, pts: st.rec });
  st.rec = null;
}
export const fillN = c => fill(c.w, 'ramp');
