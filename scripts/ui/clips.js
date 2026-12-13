// Clip operations on the grid: split at the cursor, join neighbours, make a clip from a row of note steps.
import { newId, clone, newCube } from '../model/cube.js';
import { fitNotes } from '../cubes/sequencing/clip.js';

const CLIP = 'sequencing/clip', NOTE = 'sequencing/note';

export function initClips(app) {
  const sel = () => [...app.selection].map(id => app.project.cubes.get(id)).filter(Boolean);

  // Split the clip under the cursor at the cursor's column: notes that start left of the line stay (cut at the line).
  app.splitClip = () => {
    const o = app.cursor && app.project.at(app.cursor.x, app.cursor.y), c = o && o.c;
    if (!c || c.type !== CLIP) { app.toast('put the cursor on a clip column to split at'); return false; }
    const at = app.cursor.x - c.x;
    if (at < 1) { app.toast('the cursor is at the start of the clip: move it to the column to split at'); return false; }
    const left = { ...clone(c), w: at, params: { ...c.params, notes: fitNotes(c.params.notes || [], at, c.h) } };
    const right = { ...clone(c), id: newId(), x: c.x + at, w: c.w - at, params: { ...c.params, notes: (c.params.notes || []).filter(n => n.t >= at).map(n => ({ ...n, t: n.t - at })) } };
    app.exec('split clip', { op: 'batch', cmds: [{ op: 'replace', cube: left }, { op: 'add', cube: right }] });
    app.selection = new Set([right.id]); app.emit('select');
    return true;
  };

  // Join selected clips that sit side by side in the same rows into the leftmost one.
  app.joinClips = () => {
    const cs = sel().sort((a, b) => a.x - b.x);
    if (cs.length < 2 || cs.some(c => c.type !== CLIP || c.y !== cs[0].y || c.h !== cs[0].h)) { app.toast('select two or more clips side by side in the same rows'); return false; }
    for (let i = 1; i < cs.length; i++) if (cs[i - 1].x + cs[i - 1].w !== cs[i].x) { app.toast('the clips must touch'); return false; }
    const w = cs.reduce((s, c) => s + c.w, 0);
    if (w > 64) { app.toast('a clip is at most 64 columns'); return false; }
    const notes = cs.flatMap(c => (c.params.notes || []).map(n => ({ ...n, t: n.t + c.x - cs[0].x })));
    const joined = { ...clone(cs[0]), w, params: { ...cs[0].params, notes } };
    app.exec(`join ${cs.length} clips`, { op: 'batch', cmds: [...cs.slice(1).map(c => ({ op: 'remove', id: c.id })), { op: 'replace', cube: joined }] });
    app.selection = new Set([joined.id]); app.emit('select');
    return true;
  };

  // Replace a selected row of note steps by one clip with the same notes (offset, repeats and gate become note times).
  app.clipFromSteps = () => {
    const cs = sel().sort((a, b) => a.x - b.x);
    if (!cs.length || cs.some(c => c.type !== NOTE || c.y !== cs[0].y)) { app.toast('select note steps in one row'); return false; }
    const x0 = cs[0].x, x1 = cs[cs.length - 1].x + cs[cs.length - 1].w, ids = new Set(cs.map(c => c.id));
    if (x1 - x0 > 64) { app.toast('a clip is at most 64 columns'); return false; }
    if (!app.project.free(x0, cs[0].y, x1 - x0, 1, ids)) { app.toast('other cubes sit between the steps'); return false; }
    const notes = [];
    for (const s of cs) {
      if (!s.on) continue;
      const off = s.params.offset || 0, r = Math.max(1, Math.round(s.params.repeats || 1)), gate = s.params.gate === undefined ? 1 : s.params.gate;
      const part = s.w * (1 - off) / r;
      for (let k = 0; k < r; k++) notes.push({ t: +(s.x - x0 + s.w * off + k * part).toFixed(6), d: +(part * gate).toFixed(6), p: s.knobs[0], v: 0 });
    }
    const clip = { ...newCube(CLIP, { w: x1 - x0, params: { notes } }), x: x0, y: cs[0].y };
    app.exec(`clip from ${cs.length} note step${cs.length > 1 ? 's' : ''}`, { op: 'batch', cmds: [...cs.map(c => ({ op: 'remove', id: c.id })), { op: 'add', cube: clip }] });
    app.selection = new Set([clip.id]); app.emit('select');
    return true;
  };
}
