// Cube instances: {id, type, x, y, w, h, on, knobs:[], params:{}, inputs:{port:{gain, enabled}}}.
// DOM-free: used by the UI, the engine and the tests.
import { REGISTRY } from '../cubes/index.js';

export const defOf = type => REGISTRY[type];

const norm = p => (p == null ? null : typeof p === 'string' ? { type: p } : p);

// Ports of an instance, normalised and sized: W/E have h entries, N/S have w entries.
export function portsOf(c) {
  const def = defOf(c.type), p = def.ports ? def.ports(c) : {};
  const side = (arr, n) => Array.from({ length: n }, (_, i) => norm(arr ? arr[i] : null));
  return { W: side(p.W, c.h), N: side(p.N, c.w), E: side(p.E, c.h), S: side(p.S, c.w) };
}

export function knobsOf(c) {
  const def = defOf(c.type);
  return def.knobs ? def.knobs(c) : [];
}

export const paramDefs = c => {
  const def = defOf(c.type);
  return typeof def.params === 'function' ? def.params(c) : def.params || [];
};

// Effective settings of an input port ('W0', 'N2'...).
export function inputOf(c, portName, ports = portsOf(c)) {
  const side = portName[0], i = +portName.slice(1), decl = ports[side][i];
  const saved = c.inputs && c.inputs[portName];
  return {
    gain: saved && saved.gain !== undefined ? saved.gain : 1,
    enabled: saved && saved.enabled !== undefined ? saved.enabled : !(decl && decl.enabled === false),
  };
}

let counter = 0;
export const newId = () => 'c' + Date.now().toString(36) + (counter++).toString(36) + Math.floor(Math.random() * 1296).toString(36);

// Knob values follow the knob list; resizing keeps values by index and fills new ones with defaults.
export function fixKnobs(c) {
  const ks = knobsOf(c), old = c.knobs || [];
  c.knobs = ks.map((k, i) => (i < old.length && typeof old[i] === 'number' ? old[i] : k.def));
  return c;
}

export function newCube(type, o = {}) {
  const def = defOf(type);
  if (!def) throw new Error('unknown cube type ' + type);
  const size = def.size || { w: 1, h: 1 };
  const params = {};
  for (const p of (typeof def.params === 'function' ? [] : def.params || [])) params[p.key] = p.def && typeof p.def === 'object' ? clone(p.def) : p.def;
  Object.assign(params, o.params ? clone(o.params) : {});
  const c = { id: o.id || newId(), type, x: o.x || 0, y: o.y || 0, w: o.w || size.w, h: o.h || size.h, on: o.on !== false, knobs: [], params, inputs: {} };
  if (typeof def.params === 'function') for (const p of def.params(c)) if (!(p.key in c.params)) c.params[p.key] = p.def;
  c.knobs = o.knobs ? o.knobs.slice() : [];
  fixKnobs(c);
  if (o.inputs) c.inputs = JSON.parse(JSON.stringify(o.inputs));
  return c;
}

export const clone = c => JSON.parse(JSON.stringify(c));
