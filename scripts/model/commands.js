// Every edit is a serialisable command. apply() mutates the project and returns the inverse command.
// DOM-free.
import { clone, fixKnobs, inputOf, defOf, logical } from './cube.js';

// Commands that change the topology (the engine needs a new table) rather than a value. setOn is one because an
// insulator that is off stops blocking.
const STRUCTURAL = new Set(['add', 'remove', 'move', 'resize', 'replace', 'setParam', 'transpose', 'setOn']);
export const isStructural = cmd => (cmd.op === 'batch' ? cmd.cmds.some(isStructural) : STRUCTURAL.has(cmd.op));

export function apply(project, cmd) {
  const cubes = project.cubes, c = cmd.id ? cubes.get(cmd.id) : null;
  let inv;
  switch (cmd.op) {
    case 'add':
      cubes.set(cmd.cube.id, clone(cmd.cube));
      inv = { op: 'remove', id: cmd.cube.id };
      break;
    case 'remove':
      inv = { op: 'add', cube: clone(c) };
      cubes.delete(cmd.id);
      break;
    case 'move':
      inv = { op: 'move', id: cmd.id, x: c.x, y: c.y };
      c.x = cmd.x; c.y = cmd.y;
      break;
    case 'resize':
      inv = { op: 'replace', cube: clone(c) };
      c.w = cmd.w; c.h = cmd.h; fixKnobs(c);
      if (defOf(c.type).fit) defOf(c.type).fit(logical(c));  // content that follows the size (clips); shares params
      break;
    case 'transpose': {
      // Mirror cubes across the diagonal through (x, y): positions swap their offsets, footprints swap w and h,
      // and each cube's ports swap W<->N, E<->S. Its own inverse.
      for (const id of cmd.ids) {
        const k = cubes.get(id), dx = k.x - cmd.x, dy = k.y - cmd.y;
        k.x = cmd.x + dy; k.y = cmd.y + dx; [k.w, k.h] = [k.h, k.w];
        if (k.tr) delete k.tr; else k.tr = true;
      }
      inv = { ...cmd };
      break;
    }
    case 'replace':
      inv = { op: 'replace', cube: clone(cubes.get(cmd.cube.id)) };
      cubes.set(cmd.cube.id, clone(cmd.cube));
      break;
    case 'setParam':
      inv = { op: 'replace', cube: clone(c) };
      c.params[cmd.key] = cmd.value; fixKnobs(c);
      break;
    case 'setKnob':
      inv = { op: 'setKnob', id: cmd.id, i: cmd.i, value: c.knobs[cmd.i] };
      c.knobs[cmd.i] = cmd.value;
      break;
    case 'setOn':
      inv = { op: 'setOn', id: cmd.id, value: c.on };
      c.on = cmd.value;
      break;
    case 'setInput': {
      const old = inputOf(c, cmd.port);
      inv = { op: 'setInput', id: cmd.id, port: cmd.port, gain: old.gain, enabled: old.enabled };
      c.inputs[cmd.port] = { gain: cmd.gain !== undefined ? cmd.gain : old.gain, enabled: cmd.enabled !== undefined ? cmd.enabled : old.enabled };
      break;
    }
    case 'batch':
      inv = { op: 'batch', cmds: cmd.cmds.map(sub => apply(project, sub)).reverse() };
      break;
    default:
      throw new Error('unknown command ' + cmd.op);
  }
  project.changed();
  return inv;
}

// Undo/redo over a linear history of labelled commands.
export class History {
  constructor() { this.entries = []; this.index = 0; }   // entries[0..index) are applied
  push(label, cmd, inv) {
    this.entries.length = this.index;
    this.entries.push({ label, cmd, inv });
    this.index++;
  }
  canUndo() { return this.index > 0; }
  canRedo() { return this.index < this.entries.length; }
  undo(project) { if (!this.canUndo()) return null; const e = this.entries[--this.index]; apply(project, e.inv); return e.inv; }
  redo(project) { if (!this.canRedo()) return null; const e = this.entries[this.index++]; e.inv = apply(project, e.cmd); return e.cmd; }
  clear() { this.entries = []; this.index = 0; }
}
