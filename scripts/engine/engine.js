// The audio engine: runs the cube graph block by block. Platform-free (worklet, offline tests).
import { BLOCK } from '../cubes/lib.js';
import { defOf, portsOf, knobsOf } from '../model/cube.js';
import { topoOrder } from '../model/project.js';

export const ZERO = new Float64Array(BLOCK);
const KNOB_ALPHA_TAU = 0.005;          // knob smoothing time constant, seconds
const CHANNELS = 2;

// A cube's runtime object. Cube process() functions read:
//   c.W[i], c.N[j]   attenuated input buffers (never write to them)
//   c.Wr[i], c.Nr[j] raw input buffers;  c.Wc[i], c.Nc[j] connected and enabled
//   c.E[i], c.S[j]   output buffers to fill
//   c.k[i] knob value at block end, c.k0[i] at block start;  c.params, c.state, c.sr, c.events
export function createRuntime(spec, sr) {
  const def = defOf(spec.type);
  const c = {
    id: spec.id, type: spec.type, def, sr, w: spec.w, h: spec.h,
    on: spec.on, params: { ...spec.params }, events: [],
    E: Array.from({ length: spec.h }, () => new Float64Array(BLOCK)),
    S: Array.from({ length: spec.w }, () => new Float64Array(BLOCK)),
  };
  c.ports = portsOf(c);
  c.knobDefs = knobsOf(c);
  c.kt = c.knobDefs.map((k, i) => (spec.knobs && spec.knobs[i] !== undefined ? spec.knobs[i] : k.def));
  c.k = c.kt.slice(); c.k0 = c.kt.slice();
  c.inSet = {}; c.gcur = {}; c.att = {};
  c.Wsrc = new Array(c.h).fill(ZERO); c.Nsrc = new Array(c.w).fill(ZERO);
  c.W = c.Wsrc.slice(); c.N = c.Nsrc.slice(); c.Wr = c.Wsrc.slice(); c.Nr = c.Nsrc.slice();
  c.Wc = new Array(c.h).fill(false); c.Nc = new Array(c.w).fill(false);
  c.passE = c.ports.E.map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
  c.passS = c.ports.S.map((p, j) => (p ? -1 : j)).filter(j => j >= 0);
  setInputs(c, spec.inputs || {});
  for (const p in c.inSet) c.gcur[p] = c.inSet[p].enabled ? c.inSet[p].gain : 0;
  c.state = def.init ? def.init(c) : {};
  return c;
}

function setInputs(c, inputs) {
  for (let i = 0; i < c.h; i++) c.inSet['W' + i] = inputs['W' + i] || { gain: 1, enabled: true };
  for (let j = 0; j < c.w; j++) c.inSet['N' + j] = inputs['N' + j] || { gain: 1, enabled: true };
}

// Attenuate one input; gain changes ramp over the block.
function prepInput(c, name, src, n) {
  const set = c.inSet[name], target = set.enabled ? set.gain : 0, cur = c.gcur[name];
  c.gcur[name] = target;
  if (src === ZERO) return ZERO;
  if (cur === 1 && target === 1) return src;
  if (cur === 0 && target === 0) return ZERO;
  const buf = c.att[name] || (c.att[name] = new Float64Array(BLOCK));
  for (let s = 0; s < n; s++) buf[s] = src[s] * (cur + (target - cur) * (s + 1) / n);
  return buf;
}

export function processCube(c, n, ctx) {
  for (let i = 0; i < c.h; i++) {
    const src = c.Wsrc[i];
    c.Wr[i] = src; c.W[i] = prepInput(c, 'W' + i, src, n); c.Wc[i] = src !== ZERO && c.inSet['W' + i].enabled;
  }
  for (let j = 0; j < c.w; j++) {
    const src = c.Nsrc[j];
    c.Nr[j] = src; c.N[j] = prepInput(c, 'N' + j, src, n); c.Nc[j] = src !== ZERO && c.inSet['N' + j].enabled;
  }
  const a = 1 - Math.exp(-(n / c.sr) / KNOB_ALPHA_TAU);
  for (let i = 0; i < c.kt.length; i++) {
    const t = c.kt[i], v = c.k[i];
    c.k0[i] = v;
    c.k[i] = c.knobDefs[i].scale === 'int' || c.knobDefs[i].smooth === false || !isFinite(t) || !isFinite(v) || Math.abs(t - v) < 1e-9 ? t : v + (t - v) * a;
  }
  if (c.on) c.def.process(c, n, ctx);
  else if (c.def.bypass) c.def.bypass(c, n, ctx);
  else defaultBypass(c, n);
  for (const i of c.passE) c.E[i].set(c.Wr[i].subarray(0, n));
  for (const j of c.passS) c.S[j].set(c.Nr[j].subarray(0, n));
  if (c.events.length) c.events.length = 0;
}

// Default meaning of "off": W passes to E and N passes to S, unattenuated.
export function defaultBypass(c, n) {
  for (let i = 0; i < c.h; i++) c.E[i].set(c.Wr[i].subarray(0, n));
  for (let j = 0; j < c.w; j++) c.S[j].set(c.Nr[j].subarray(0, n));
}

export class Engine {
  constructor(sr) {
    this.sr = sr;
    this.cubes = new Map();
    this.order = [];
    this.ports = [];          // output buffers in stats order
    this.outBus = Array.from({ length: CHANNELS }, () => new Float64Array(BLOCK));
    this.ctx = { sr, inBus: [], outBus: this.outBus, time: 0 };
    this.resetStats();
  }

  // Cubes keep their state across topologies when id, type, size and params are unchanged.
  setTopology(topo) {
    const old = this.cubes, next = new Map();
    for (const s of topo.cubes) {
      if (!defOf(s.type)) continue;
      let c = old.get(s.id);
      if (!c || c.type !== s.type || c.w !== s.w || c.h !== s.h || JSON.stringify(c.params) !== JSON.stringify(s.params)) c = createRuntime(s, this.sr);
      c.on = s.on;
      s.knobs.forEach((v, i) => { if (i < c.kt.length) c.kt[i] = v; });
      setInputs(c, s.inputs || {});
      c.Wsrc.fill(ZERO); c.Nsrc.fill(ZERO);
      next.set(s.id, c);
    }
    const edges = topo.edges.filter(e => next.has(e.from) && next.has(e.to));
    for (const e of edges) {
      const a = next.get(e.from), b = next.get(e.to);
      const src = e.out[0] === 'E' ? a.E[+e.out.slice(1)] : a.S[+e.out.slice(1)];
      if (e.inp[0] === 'W') b.Wsrc[+e.inp.slice(1)] = src; else b.Nsrc[+e.inp.slice(1)] = src;
    }
    this.cubes = next;
    this.order = topoOrder([...next.keys()], edges).map(id => next.get(id));
    this.ports = [];
    for (const s of topo.cubes) { const c = next.get(s.id); if (!c) continue; this.ports.push(...c.E, ...c.S); }
    this.resetStats();
  }

  command(cmd) {
    const c = this.cubes.get(cmd.id);
    if (!c) return;
    if (cmd.op === 'setKnob') c.kt[cmd.i] = cmd.value;
    else if (cmd.op === 'setOn') c.on = cmd.value;
    else if (cmd.op === 'setInput') {
      const s = c.inSet[cmd.port];
      if (s) c.inSet[cmd.port] = { gain: cmd.gain !== undefined ? cmd.gain : s.gain, enabled: cmd.enabled !== undefined ? cmd.enabled : s.enabled };
    } else if (cmd.op === 'event') c.events.push(cmd.data);
  }

  // inputs: array of Float32Array channels (may be empty); outputs: array of Float32Array channels.
  process(n, inputs, outputs) {
    for (const b of this.outBus) b.fill(0, 0, n);
    this.ctx.inBus = inputs || [];
    for (const c of this.order) processCube(c, n, this.ctx);
    this.ctx.time += n;
    if (outputs) for (let ch = 0; ch < outputs.length; ch++) {
      const o = outputs[ch], b = this.outBus[ch % CHANNELS];
      for (let s = 0; s < n; s++) { const v = b[s]; o[s] = v > 1 ? 1 : v < -1 ? -1 : v === v ? v : 0; }
    }
    this.accumulate(n);
  }

  resetStats() {
    const P = this.ports.length;
    this.pk = new Float64Array(P); this.mn = new Float64Array(P).fill(Infinity); this.mx = new Float64Array(P).fill(-Infinity);
    this.last = new Float64Array(P);
  }

  accumulate(n) {
    for (let p = 0; p < this.ports.length; p++) {
      const b = this.ports[p];
      let pk = this.pk[p], mn = this.mn[p], mx = this.mx[p];
      for (let s = 0; s < n; s++) { const v = b[s]; if (v < mn) mn = v; if (v > mx) mx = v; const a = v < 0 ? -v : v; if (a > pk) pk = a; }
      this.pk[p] = pk; this.mn[p] = mn; this.mx[p] = mx; this.last[p] = b[n - 1];
    }
  }

  // Per output port since the last call: peak |v|, min, max, last value.
  takeStats() {
    const s = { pk: Float32Array.from(this.pk), mn: Float32Array.from(this.mn), mx: Float32Array.from(this.mx), last: Float32Array.from(this.last) };
    // messages cubes leave in state.outbox (e.g. recorded clip takes)
    for (const c of this.cubes.values()) if (c.state.outbox && c.state.outbox.length) { (s.out || (s.out = [])).push(...c.state.outbox); c.state.outbox.length = 0; }
    this.pk.fill(0); this.mn.fill(Infinity); this.mx.fill(-Infinity);
    return s;
  }
}
