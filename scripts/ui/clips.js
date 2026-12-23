// Clip operations on the grid: split at the cursor, join neighbours. Any cube with cut()/join() is a clip.
import { newId, clone, defOf } from '../model/cube.js';

const isClip = c => { const d = c && defOf(c.type); return !!(d && d.cut && d.join) && !c.tr; };   // transposed clips: not yet

const MAX_TAKES = 8;

export function initClips(app) {
  // A recorded pass from the engine: the clip turns it into content (def.take) and keeps it as the newest take.
  app.onEngineMessage = m => {
    if (m.type !== 'take') return;
    const c = app.project.cubes.get(m.id), def = c && defOf(c.type);
    if (!def || !def.take) return;
    const patch = def.take({ ...c, sr: m.sr }, m.pts, m.block), takes = [...(c.params.takes || []), patch].slice(-MAX_TAKES);
    app.exec(`${def.name}: record take ${takes.length}`, { op: 'batch', cmds: [...Object.entries(patch), ['takes', takes]].map(([key, value]) => ({ op: 'setParam', id: c.id, key, value })) });
  };
  // Make an earlier take the clip's content again.
  app.useTake = (c, k) => {
    const def = defOf(c.type), t = (c.params.takes || [])[k];
    if (t) app.exec(`${def.name}: use take ${k + 1}`, { op: 'batch', cmds: Object.entries(t).map(([key, value]) => ({ op: 'setParam', id: c.id, key, value })) });
  };

  const sel = () => [...app.selection].map(id => app.project.cubes.get(id)).filter(Boolean);

  // Split the clip under the cursor at the cursor's column: content that starts left of the line stays (cut at the line).
  app.splitClip = () => {
    const o = app.cursor && app.project.at(app.cursor.x, app.cursor.y), c = o && o.c;
    if (!isClip(c)) { app.toast('put the cursor on a clip column to split at'); return false; }
    const at = app.cursor.x - c.x, def = defOf(c.type);
    if (at < 1) { app.toast('the cursor is at the start of the clip: move it to the column to split at'); return false; }
    const left = { ...clone(c), w: at, params: { ...c.params, ...def.cut(c.params, 0, at) } };
    const right = { ...clone(c), id: newId(), x: c.x + at, w: c.w - at, params: { ...c.params, ...def.cut(c.params, at, c.w), takes: [] } };
    app.exec('split clip', { op: 'batch', cmds: [{ op: 'replace', cube: left }, { op: 'add', cube: right }] });
    app.selection = new Set([right.id]); app.emit('select');
    return true;
  };

  // Join selected clips of one kind that sit side by side in a row into the leftmost one.
  app.joinClips = () => {
    const cs = sel().sort((a, b) => a.x - b.x);
    if (cs.length < 2 || cs.some(c => !isClip(c) || c.type !== cs[0].type || c.y !== cs[0].y)) { app.toast('select two or more clips of one kind side by side in a row'); return false; }
    for (let i = 1; i < cs.length; i++) if (cs[i - 1].x + cs[i - 1].w !== cs[i].x) { app.toast('the clips must touch'); return false; }
    const w = cs.reduce((s, c) => s + c.w, 0), def = defOf(cs[0].type);
    if (w > def.resize.w[1]) { app.toast(`a clip is at most ${def.resize.w[1]} columns`); return false; }
    const joined = { ...clone(cs[0]), w, params: { ...cs[0].params, ...def.join(cs.map(c => [c.params, c.x - cs[0].x, c.w])) } };
    app.exec(`join ${cs.length} clips`, { op: 'batch', cmds: [...cs.slice(1).map(c => ({ op: 'remove', id: c.id })), { op: 'replace', cube: joined }] });
    app.selection = new Set([joined.id]); app.emit('select');
    return true;
  };
}
