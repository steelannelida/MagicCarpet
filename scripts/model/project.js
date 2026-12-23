// A project: the cubes on the grid plus metadata. DOM-free.
import { defOf, portsOf, gridPorts, inputOf, newCube, fixKnobs, clone, logical, toLogical } from './cube.js';

export const FORMAT = 'cubegrid';
export const VERSION = 2;            // 2: empty cells conduct

// Old cube types replaced by another: type -> (saved cube) -> {type, params}. Their knobs are dropped.
// Older saved cubes, rewritten on load.
const ratio = (c, num, den) => { const { num: _n, den: _d, ...params } = c.params || {}; return { ...c, type: 'time/ratio', params, knobs: [num, den] }; };
// Old single steps become one-segment clips.
const noteStep = c => {
  const P = c.params || {}, w = c.w || 1, off = P.offset || 0, r = Math.max(1, Math.round(P.repeats || 1)), gate = P.gate === undefined ? 1 : P.gate, part = w * (1 - off) / r;
  const p = (c.knobs || [])[0] === undefined ? 60 : c.knobs[0];
  return { ...c, type: 'sequencing/clip', knobs: [], params: { notes: Array.from({ length: r }, (_, k) => ({ t: w * off + k * part, d: part * gate, p })) } };
};
// Old knob-driven curves: K points as knobs x_0..x_K-1, y_0..y_K-1[, bend_0..bend_K-2] -> one Curve with its points.
const knobCurve = bends => c => {
  const K = c.w || 3, k = c.knobs || [], pts = [];
  for (let j = 0; j < K; j++) pts.push([k[j] ?? j / (K - 1), k[K + j] ?? j / (K - 1), ...(bends && j < K - 1 && k[2 * K + j] ? [k[2 * K + j]] : [])]);
  return { ...c, type: 'math/curve', w: 1, h: 1, knobs: [], params: { pts } };
};
const MIGRATE = {
  'math/breakpoints': knobCurve(false),
  'math/curve': c => (c.knobs && c.knobs.length ? knobCurve(true)(c) : c),
  'sequencing/clip': c => (c.h > 1 ? { ...c, h: 1, params: { ...c.params, notes: ((c.params || {}).notes || []).filter(n => !n.v) } } : c),   // clips had voices
  'sequencing/note': noteStep,
  'sequencing/ramp': c => { const w = c.w || 1, k = Math.max(1, Math.round((c.knobs || [])[0] || 1)); return { ...c, type: 'sequencing/rampclip', knobs: [], params: { segs: Array.from({ length: k }, (_, i) => ({ t: i * w / k, d: w / k, pts: [[0, 0], [1, 1]] })) } }; },
  'sequencing/rt': c => ({ ...c, type: 'sequencing/timeclip', knobs: [], params: { segs: [{ t: 0, d: c.w || 1, start: 0, speed: (c.knobs || [])[0] || 1 }] } }),
  'time/multiply': c => ratio(c, (c.knobs || [])[0] || 2, 1),
  'time/divide': c => ratio(c, 1, (c.knobs || [])[0] || 4),
  'sequencing/constant': c => ({ ...c, type: 'envelopes/constant' }),
  'sequencing/sequencer': c => (c.params && c.params.mode ? c : { ...c, params: { ...c.params, mode: 'cycle' }, knobs: [] }),   // had step lengths
  'time/ratio': c => (c.params && 'num' in c.params ? ratio(c, c.params.num, c.params.den || 1) : c),   // N:M were params
};

export class Project {
  constructor(name = 'untitled') {
    this.name = name;
    this.cubes = new Map();
    this.view = null;
    this._cells = null;
  }

  static fromJSON(o) {
    if (!o || o.format !== FORMAT) throw new Error('not a cube grid project');
    const p = new Project(o.name || 'untitled');
    for (let c of o.cubes || []) {
      if (MIGRATE[c.type]) c = MIGRATE[c.type](c);
      if (!defOf(c.type)) { console.warn('skipping unknown cube type', c.type); continue; }
      const cube = newCube(c.type, c);
      cube.x = c.x; cube.y = c.y;
      p.cubes.set(cube.id, cube);
    }
    p.view = o.view || null;
    if ((o.version || 1) < 2) insulateGaps(p);
    return p;
  }

  toJSON() {
    return { format: FORMAT, version: VERSION, name: this.name, view: this.view, cubes: [...this.cubes.values()].map(clone) };
  }

  changed() { this._cells = null; }

  // 'x,y' -> {c, cx, cy}
  cells() {
    if (this._cells) return this._cells;
    const m = new Map();
    for (const c of this.cubes.values())
      for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) m.set((c.x + i) + ',' + (c.y + j), { c, cx: i, cy: j });
    return (this._cells = m);
  }

  at(x, y) { return this.cells().get(x + ',' + y) || null; }

  // Can a rectangle be occupied, ignoring the cubes in `ignore` (a Set of ids)?
  free(x, y, w, h, ignore) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = this.at(x + i, y + j);
      if (o && !(ignore && ignore.has(o.c.id))) return false;
    }
    return true;
  }

  bounds(ids = null) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of this.cubes.values()) {
      if (ids && !ids.has(c.id)) continue;
      x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + c.w); y1 = Math.max(y1, c.y + c.h);
    }
    return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  edges() { return computeEdges(this); }
}

// Placement is patching: E->W and S->N between neighbouring cells. Empty cells conduct: a declared output
// reaches the first cube to its right (E) or below it (S) across any number of empty cells; crossing signals do
// not interfere. Pass-through (undeclared) outputs reach only an adjacent cube. Insulators stop conduction on
// their axis and are transparent on the other. Edges across empty cells carry `gap` (the number of cells crossed).
export const INSULATOR = 'routing/insulator';
const FLIP = { h: 'v', v: 'h', both: 'both' };
const blocks = (c, axis) => { if (c.type !== INSULATOR || c.on === false) return false; const d = c.tr ? FLIP[c.params.dir] : c.params.dir; return d === 'both' || d === axis; };
export function computeEdges(project, conduct = true) {
  const edges = [], b = project.bounds();
  for (const c of project.cubes.values()) {
    if (c.type === INSULATOR) continue;
    const ports = gridPorts(c);
    // edges name ports logically (out, inp) and keep the grid sides (gout, ginp) for drawing
    const scan = (out, x, y, dx, dy, declared) => {
      for (let gap = 0; x <= b.x + b.w && y <= b.y + b.h; gap++, x += dx, y += dy) {
        const o = project.at(x, y);
        if (o && o.c.type !== INSULATOR) {
          const ginp = dx ? 'W' + o.cy : 'N' + o.cx;
          if (gap === 0 || declared) edges.push({ from: c.id, out: toLogical(c, out), to: o.c.id, inp: toLogical(o.c, ginp), gout: out, ginp, ...(gap ? { gap } : {}) });
          return;
        }
        if (!conduct || (o && blocks(o.c, dx ? 'h' : 'v'))) return;
        if (!declared) return;
      }
    };
    for (let i = 0; i < c.h; i++) scan('E' + i, c.x + c.w, c.y + i, 1, 0, !!ports.E[i]);
    for (let j = 0; j < c.w; j++) scan('S' + j, c.x + j, c.y + c.h, 0, 1, !!ports.S[j]);
  }
  return edges;
}

// Version 1 projects had no conduction: put an insulator in the first empty cell of every new connection
// across empty cells, so the project keeps its connections.
export function insulateGaps(p) {
  const old = new Set(computeEdges(p, false).map(e => e.from + e.gout));
  for (const e of computeEdges(p)) {
    if (!e.gap || old.has(e.from + e.gout)) continue;
    const c = p.cubes.get(e.from), i = +e.gout.slice(1), h = e.gout[0] === 'E';
    const x = h ? c.x + c.w : c.x + i, y = h ? c.y + i : c.y + c.h, o = p.at(x, y), axis = h ? 'h' : 'v';
    if (o) { if (o.c.type === INSULATOR && o.c.params.dir !== axis) o.c.params.dir = 'both'; }
    else { const ins = newCube(INSULATOR, { x, y, params: { dir: axis } }); p.cubes.set(ins.id, ins); }
    p.changed();
  }
}

// Topological order of cube ids (Kahn); cubes in cycles are appended at the end.
export function topoOrder(ids, edges) {
  const indeg = new Map(ids.map(id => [id, 0])), succ = new Map(ids.map(id => [id, []]));
  for (const e of edges) { indeg.set(e.to, indeg.get(e.to) + 1); succ.get(e.from).push(e.to); }
  const q = ids.filter(id => indeg.get(id) === 0), out = [];
  while (q.length) {
    const id = q.shift(); out.push(id);
    for (const t of succ.get(id)) { indeg.set(t, indeg.get(t) - 1); if (indeg.get(t) === 0) q.push(t); }
  }
  if (out.length < ids.length) { const seen = new Set(out); for (const id of ids) if (!seen.has(id)) out.push(id); }
  return out;
}

// Resolved signal type of every output port: 'id:E0' -> type (or null when nothing flows).
export function resolveTypes(project, edges = computeEdges(project)) {
  const into = new Map(edges.map(e => [e.to + ':' + e.inp, e]));
  const types = new Map();
  for (const id of topoOrder([...project.cubes.keys()], edges)) {
    const c = project.cubes.get(id), ports = portsOf(c);
    const src = inp => { const e = into.get(id + ':' + inp); return e ? types.get(e.from + ':' + e.out) || null : null; };
    const resolve = (decl, opposite) => {
      if (!decl) return src(opposite);                                  // undeclared output passes its input through
      if (decl.type.startsWith('same:')) return src(decl.type.slice(5)) || decl.fallback || 'level';
      return decl.type;
    };
    ports.E.forEach((d, i) => types.set(id + ':E' + i, resolve(d, 'W' + i)));
    ports.S.forEach((d, j) => types.set(id + ':S' + j, resolve(d, 'N' + j)));
  }
  return types;
}

// The table the engine consumes (spec/protocol.md).
export function topology(project, edges = computeEdges(project)) {
  return {
    cubes: [...project.cubes.values()].map(c => {
      const ports = portsOf(c), inputs = {};
      ports.W.forEach((_, i) => (inputs['W' + i] = inputOf(c, 'W' + i, ports)));
      ports.N.forEach((_, j) => (inputs['N' + j] = inputOf(c, 'N' + j, ports)));
      const L = logical(c);
      return { id: c.id, type: c.type, w: L.w, h: L.h, on: c.on, knobs: c.knobs.slice(), params: { ...c.params }, inputs };
    }),
    edges: edges.map(({ from, out, to, inp }) => ({ from, out, to, inp })),
  };
}

export { fixKnobs };
