// UI tests: drive the real app in an iframe with synthetic pointer and key events.
const out = [], fails = [];
const log = s => out.push(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = document.getElementById('app');
await new Promise(r => frame.addEventListener('load', r, { once: true }));
const win = frame.contentWindow, doc = frame.contentDocument;
for (let i = 0; i < 200 && !(win.cubeGrid && win.cubeGrid.ready); i++) await sleep(50);
const app = win.cubeGrid, cv = doc.getElementById('grid');

function at(cx, cy, fx = 0.5, fy = 0.5) {           // client coords of a point inside grid cell (cx, cy)
  const b = cv.getBoundingClientRect(), v = app.view;
  return { clientX: b.left + v.sx(cx + fx), clientY: b.top + v.sy(cy + fy) };
}
const ptr = (type, p, o = {}) => cv.dispatchEvent(new win.PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, ...p, ...o }));
async function click(cx, cy, fx, fy, o) { const p = at(cx, cy, fx, fy); ptr('pointermove', p, { buttons: 0 }); ptr('pointerdown', p, o); ptr('pointerup', p, o); await sleep(10); }
async function dragCells(from, to, o = {}) {
  const a = at(...from), b = at(...to);
  ptr('pointerdown', a, o);
  for (let t = 1; t <= 6; t++) ptr('pointermove', { clientX: a.clientX + (b.clientX - a.clientX) * t / 6, clientY: a.clientY + (b.clientY - a.clientY) * t / 6 }, o);
  ptr('pointerup', b, o); await sleep(10);
}
const key = (k, o = {}) => win.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, code: o.code || '', bubbles: true, ...o }));
async function test(name, fn) { try { await fn(); log('ok   ' + name); } catch (e) { fails.push(name); log('FAIL ' + name + '\n     ' + e.message); } }
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const cubeAt = (x, y) => { const o = app.project.at(x, y); return o && o.c; };

app.newProject = app.newProject;            // (kept: no confirm dialog when called directly)
app.newProject();
app.view.s = 72; app.view.ox = 20; app.view.oy = 20;

await test('library click picks a brush and the paint tool', async () => {
  const item = [...doc.querySelectorAll('#library .item')].find(n => n.dataset.name === 'Note');
  assert(item, 'library has Note');
  const r = item.getBoundingClientRect(), p = { clientX: r.left + 5, clientY: r.top + 5 };
  item.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, ...p }));
  win.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, ...p }));
  assert(app.tool === 'paint' && app.brush && app.brush.type === 'sequencing/clip', 'brush ' + JSON.stringify(app.brush));
});

await test('paint places cubes along a drag, one history step', async () => {
  const before = app.history.entries.length;
  await dragCells([1, 1], [4, 1]);
  for (let x = 1; x <= 4; x++) assert(cubeAt(x, 1) && cubeAt(x, 1).type === 'sequencing/clip', 'note at ' + x);
  assert(app.history.entries.length === before + 1, 'one entry');
});

await test('library drag places one cube', async () => {
  const item = [...doc.querySelectorAll('#library .item')].find(n => n.dataset.name === 'Sequencer');
  const r = item.getBoundingClientRect(), dest = at(1, 0, 0.3, 0.5);
  item.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 5, clientY: r.top + 5 }));
  win.dispatchEvent(new win.PointerEvent('pointermove', { bubbles: true, ...dest }));
  win.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, ...dest }));
  const c = cubeAt(1, 0);
  assert(c && c.type === 'sequencing/sequencer' && c.w === 8, 'sequencer at (1,0)');
  assert(app.edges.some(e => e.from === c.id && e.to === cubeAt(2, 1).id && e.inp === 'N0'), 'edge S1 -> note N0');
});

await test('select tool: click selects, rectangle selects, move', async () => {
  app.setTool('select');
  await click(2, 1);
  assert(app.selection.size === 1 && app.selection.has(cubeAt(2, 1).id), 'click selects');
  await dragCells([0, 3], [5, 0], {});   // from empty cell (0,3)
  assert(app.selection.size === 5, 'rect selects 5, got ' + app.selection.size);
  await click(3, 1, 0.5, 0.9);  // select single note (avoid knob/staff: bottom strip)
  const id = cubeAt(3, 1).id;
  await dragCells([3, 1, 0.5, 0.9], [3, 4, 0.5, 0.9]);
  assert(cubeAt(3, 4) && cubeAt(3, 4).id === id, 'moved to (3,4)');
  app.undo();
  assert(cubeAt(3, 1) && cubeAt(3, 1).id === id, 'undo move');
});

await test('knob drag changes the value as one step', async () => {
  const g = { ...app.newCube('routing/gain'), x: 0, y: 9 };
  app.exec('add', { op: 'add', cube: g });
  const before = app.history.index, a = at(0, 9, 0.5, 0.54);
  ptr('pointerdown', a);
  for (let i = 1; i <= 5; i++) ptr('pointermove', { clientX: a.clientX, clientY: a.clientY - i * 10 });
  ptr('pointerup', { clientX: a.clientX, clientY: a.clientY - 50 });
  await sleep(10);
  assert(app.project.cubes.get(g.id).knobs[0] > 0, 'gain increased: ' + app.project.cubes.get(g.id).knobs[0]);
  assert(app.history.index === before + 1, 'one entry');
  app.undo(); assert(app.project.cubes.get(g.id).knobs[0] === 0, 'undo knob');
});

await test('double-click resets a knob; ⌘+double-click opens the value box', async () => {
  const g = cubeAt(0, 9), p = at(0, 9, 0.5, 0.54);
  app.exec('k', { op: 'setKnob', id: g.id, i: 0, value: 3 });
  cv.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, ...p })); await sleep(5);
  assert(app.project.cubes.get(g.id).knobs[0] === 0, 'back to default: ' + app.project.cubes.get(g.id).knobs[0]);
  cv.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, metaKey: true, ...p })); await sleep(5);
  const box = doc.getElementById('knob-edit');
  assert(!box.hidden, 'value box open');
  box.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); cv.focus();
  app.exec('remove', { op: 'remove', id: g.id });
});

await test('staff click does not bypass; the LED does', async () => {
  const c = cubeAt(1, 1);
  await click(1, 1, 0.5, 0.6);
  assert(app.project.cubes.get(c.id).on === true, 'still on after a click on the staff');
  await click(1, 1, 0.9, 0.1);
  assert(app.project.cubes.get(c.id).on === false, 'LED turns off');
  await click(1, 1, 0.9, 0.1);
  assert(app.project.cubes.get(c.id).on === true, 'LED turns on');
});

await test('dragging a staff transposes every selected note (baked into the notes)', async () => {
  const a = cubeAt(1, 1), b = cubeAt(2, 1), P = id => app.project.cubes.get(id).params.notes[0].p, pa = P(a.id), pb = P(b.id), before = app.history.index;
  app.selection = new Set([a.id, b.id]); app.emit('select');
  const p = at(1, 1, 0.5, 0.6);
  ptr('pointerdown', p);
  for (let i = 1; i <= 4; i++) ptr('pointermove', { clientX: p.clientX, clientY: p.clientY - i * 6 });
  ptr('pointerup', { clientX: p.clientX, clientY: p.clientY - 24 }); await sleep(10);
  const da = P(a.id) - pa, db = P(b.id) - pb;
  assert(da > 0 && da === db, `both moved by the same amount: ${da}, ${db}`);
  assert(app.project.cubes.get(a.id).knobs[0] === 0, 'the transpose knob is back at 0');
  assert(app.history.index === before + 1, 'one step');
  app.undo();
  assert(P(a.id) === pa && P(b.id) === pb, 'undo');
});

await test('⌘+drag sideways shifts a clip\'s notes in time', async () => {
  const c = cubeAt(1, 1), t0 = c.params.notes[0].t;
  app.selection = new Set([c.id]); app.emit('select');
  const p = at(1, 1, 0.3, 0.6);
  ptr('pointerdown', p, { metaKey: true });
  for (let i = 1; i <= 4; i++) ptr('pointermove', { clientX: p.clientX + i * app.view.s / 8, clientY: p.clientY }, { metaKey: true });
  ptr('pointerup', { clientX: p.clientX + app.view.s / 2, clientY: p.clientY }, { metaKey: true }); await sleep(10);
  const n = app.project.cubes.get(c.id).params.notes[0];
  assert(n.t === t0 + 0.5, 'shifted by half a column: ' + JSON.stringify(n));
  app.undo();
  assert(app.project.cubes.get(c.id).params.notes[0].t === t0, 'undo');
});

await test('copy, paste ghost, place', async () => {
  app.selection = new Set([cubeAt(1, 1).id, cubeAt(2, 1).id]);
  app.actions.copy(); app.actions.paste();
  assert(app.placing, 'placing');
  const p = at(6, 5); ptr('pointermove', p, { buttons: 0 }); ptr('pointerdown', p); ptr('pointerup', p); await sleep(10);
  assert(cubeAt(6, 5) && cubeAt(7, 5) && !app.placing, 'pasted at (6,5),(7,5)');
  assert(cubeAt(6, 5).id !== cubeAt(1, 1).id, 'new ids');
});

await test('delete key and undo', async () => {
  app.selection = new Set([cubeAt(6, 5).id]);
  cv.focus(); key('Delete');
  assert(!cubeAt(6, 5), 'deleted'); app.undo(); assert(cubeAt(6, 5), 'restored');
});

await test('erase tool drag', async () => {
  app.setTool('erase');
  await dragCells([6, 5], [7, 5]);
  assert(!cubeAt(6, 5) && !cubeAt(7, 5), 'erased');
  app.setTool('select');
});

await test('tile fills a rectangle with copies of the selection', async () => {
  app.selection = new Set([cubeAt(2, 1).id]);
  app.setTool('tile');
  await dragCells([0, 6], [3, 7]);
  let n = 0; for (let x = 0; x <= 3; x++) for (let y = 6; y <= 7; y++) if (cubeAt(x, y)) n++;
  assert(n === 8, 'tiled 8, got ' + n);
  app.setTool('select');
});

await test('resize a variable-size cube', async () => {
  const seq = cubeAt(1, 0);
  app.selection = new Set([seq.id]); app.emit('select');
  await dragCells([8, 0, 0.92, 0.92], [10, 0, 0.5, 0.5]);
  assert(app.project.cubes.get(seq.id).w === 10, 'width 10, got ' + app.project.cubes.get(seq.id).w);
});

await test('input triangle: click mutes, double-click resets', async () => {
  const c = cubeAt(2, 1);
  await click(2, 1, 0.5, 0.05);
  assert(app.project.cubes.get(c.id).inputs.N0.enabled === false, 'muted');
  const p = at(2, 1, 0.5, 0.05); cv.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, ...p })); await sleep(5);
  assert(app.project.cubes.get(c.id).inputs.N0.enabled === true, 'reset');
  const q = at(2, 1, 0.5, 0.05);
  ptr('pointerdown', q);
  for (let i = 1; i <= 10; i++) ptr('pointermove', { clientX: q.clientX, clientY: q.clientY - i * 30 });
  ptr('pointerup', { clientX: q.clientX, clientY: q.clientY - 300 }); await sleep(10);
  const g = app.project.cubes.get(c.id).inputs.N0.gain;
  assert(g > 50 && g < 400, 'gain is not limited to 2: ' + g);
  cv.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, ...q })); await sleep(5);
});

await test('history panel jump', async () => {
  const n = app.history.index;
  const items = doc.querySelectorAll('#history li');
  items[1].click();
  assert(app.history.index === 1, 'jumped to 1');
  doc.querySelectorAll('#history li')[n].click();
  assert(app.history.index === n, 'back');
});

await test('search filters the library', async () => {
  const s = doc.getElementById('search');
  s.value = 'sine'; s.dispatchEvent(new win.Event('input'));
  const vis = [...doc.querySelectorAll('#library .item')].filter(n => !n.classList.contains('hidden'));
  assert(vis.length >= 1 && vis.every(n => n.search.includes('sine')), 'only matching items');
  s.value = ''; s.dispatchEvent(new win.Event('input'));
});

await test('autosave and reload keep the project', async () => {
  await sleep(600);
  const saved = JSON.parse(win.localStorage.getItem('cubegrid:autosave'));
  assert(saved && saved.cubes.length === app.project.cubes.size, 'autosaved ' + (saved && saved.cubes.length));
});

await test('inspector shows params and edits them', async () => {
  const c = cubeAt(2, 1);
  app.selection = new Set([c.id]); app.emit('change');
  const box = [...doc.querySelectorAll('#inspector .row')].find(r => r.textContent.startsWith('overdub')).querySelector('input');
  assert(box, 'overdub checkbox present');
  box.checked = true; box.dispatchEvent(new win.Event('change'));
  assert(app.project.cubes.get(c.id).params.overdub === true, 'overdub on');
  assert(![...doc.querySelectorAll('#inspector .row')].some(r => r.textContent.startsWith('transpose') || r.textContent.startsWith('arm')), 'no hidden knobs');
});

const add = (type, x, y, o = {}) => { const c = { ...app.newCube(type, o), x, y }; app.exec('add', { op: 'add', cube: c }); return c; };

await test('Esc leaves the paint tool, then clears the selection', async () => {
  app.setTool('paint'); key('Escape');
  assert(app.tool === 'select', 'back to select');
  app.selection = new Set([cubeAt(2, 1).id]); key('Escape');
  assert(app.selection.size === 0, 'selection cleared');
});

await test('paste goes to the cursor; arrows move the cursor', async () => {
  app.setTool('select');
  app.selection = new Set([cubeAt(2, 1).id]); app.actions.copy();
  await click(9, 8); key('ArrowRight');
  assert(app.cursor.x === 10 && app.cursor.y === 8, 'cursor ' + JSON.stringify(app.cursor));
  key('v', { metaKey: true }); await sleep(200);                     // no paste event here: the fallback pastes
  assert(cubeAt(10, 8) && cubeAt(10, 8).type === 'sequencing/clip' && !app.placing, 'pasted at cursor');
  assert(app.selection.size === 0 && app.cursor.x === 11 && app.cursor.y === 8, 'nothing selected, cursor after the paste: ' + JSON.stringify(app.cursor));
  key('ArrowRight');
  assert(app.cursor.x === 12 && cubeAt(10, 8), 'arrows move the cursor, not the pasted cube');
});

await test('wire tool lays straight wires and turns', async () => {
  app.setTool('wire');
  const a = at(11, 2), b = at(13, 2), c = at(13, 4);
  ptr('pointerdown', a); ptr('pointermove', at(12, 2)); ptr('pointermove', b); ptr('pointermove', at(13, 3)); ptr('pointermove', c); ptr('pointerup', c); await sleep(10);
  const p = (x, y) => cubeAt(x, y) && cubeAt(x, y).type === 'routing/through' && Object.keys(cubeAt(x, y).params).filter(k => cubeAt(x, y).params[k]).join();
  assert(p(11, 2) === 'we' && p(12, 2) === 'we' && p(13, 2) === 'ws' && p(13, 3) === 'ns' && p(13, 4) === 'ns', [p(11, 2), p(12, 2), p(13, 2), p(13, 3), p(13, 4)].join('|'));
  key('Escape');
});

await test('Alt+drag copies the selection', async () => {
  const note = cubeAt(10, 8), n = app.project.cubes.size;
  app.selection = new Set([note.id]);
  await dragCells([10, 8, 0.5, 0.9], [10, 10, 0.5, 0.9], { altKey: true });
  assert(cubeAt(10, 8) && cubeAt(10, 8).id === note.id, 'original stays');
  assert(cubeAt(10, 10) && cubeAt(10, 10).id !== note.id && cubeAt(10, 10).type === note.type, 'copy at (10,10)');
  assert(app.project.cubes.size === n + 1 && app.selection.has(cubeAt(10, 10).id), 'one more cube, selected');
  app.undo();
  assert(!cubeAt(10, 10), 'undo');
});

await test('a cube moved onto a wire replaces it', async () => {
  const note = cubeAt(10, 8);
  app.selection = new Set([note.id]);
  await dragCells([10, 8, 0.5, 0.9], [12, 2, 0.5, 0.9]);
  assert(cubeAt(12, 2) && cubeAt(12, 2).id === note.id, 'note now at (12,2)');
  app.undo();
  assert(cubeAt(12, 2) && cubeAt(12, 2).type === 'routing/through', 'undo brings the wire back');
});

await test('insert column keeps connections (empty cells conduct); delete closes up', async () => {
  const a = add('oscillators/sine', 20, 0), b = add('routing/gain', 21, 0);
  assert(app.insertLine({ axis: 'x', at: 21 }), 'inserted');
  assert(app.project.cubes.get(b.id).x === 22 && !cubeAt(21, 0), 'the gap stays empty');
  assert(app.edges.some(e => e.from === a.id && e.to === b.id && e.inp === 'W0' && e.gap === 1), 'still connected across the gap');
  app.setCursor(21, 0); app.deleteLine({ axis: 'x', at: 21 });
  assert(app.project.cubes.get(b.id).x === 21 && cubeAt(21, 0).id === b.id, 'closed up');
});

await test('insert column puts a wire after a pass-through output', async () => {
  add('io/out', 30, 0); const b = add('routing/gain', 31, 0);
  assert(app.insertLine({ axis: 'x', at: 31 }), 'inserted');
  assert(cubeAt(31, 0) && cubeAt(31, 0).type === 'routing/through' && cubeAt(31, 0).params.we, 'wire in the gap');
  assert(app.edges.some(e => e.to === b.id && e.inp === 'W0'), 'still connected');
});

await test('resize handle fills copies of a fixed-size cube', async () => {
  const c = add('oscillators/sine', 20, 5);
  app.selection = new Set([c.id]); app.emit('select'); app.setTool('select');
  await dragCells([20, 5, 0.92, 0.92], [22, 5, 0.5, 0.5]);
  assert(cubeAt(21, 5) && cubeAt(22, 5) && cubeAt(22, 5).type === 'oscillators/sine', 'filled 2 copies');
});

await test('clip editor: shows for a selected clip; click adds a note, double-click deletes', async () => {
  const c = add('sequencing/clip', 40, 1, { w: 4, params: { notes: [] } });
  app.selection = new Set([c.id]); app.emit('select'); await sleep(20);
  const ed = doc.getElementById('clip-editor'), ecv = ed.querySelector('canvas');
  assert(!ed.hidden && doc.getElementById('bottom').classList.contains('clip'), 'editor visible');
  const r = ecv.getBoundingClientRect(), p = { clientX: r.left + 44 + (r.width - 44) * 0.3, clientY: r.top + r.height / 2 };
  ecv.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 2, ...p }));
  ecv.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 2, ...p })); await sleep(10);
  let notes = app.project.cubes.get(c.id).params.notes;
  assert(notes.length === 1 && notes[0].t === 1 && notes[0].d === 1, 'note at column 1: ' + JSON.stringify(notes));
  ecv.dispatchEvent(new win.MouseEvent('dblclick', { bubbles: true, ...p })); await sleep(10);
  assert(app.project.cubes.get(c.id).params.notes.length === 0, 'deleted');
  app.undo();
  assert(app.project.cubes.get(c.id).params.notes.length === 1, 'undo brings it back');
  app.selection = new Set(); app.emit('select'); await sleep(10);
  assert(ed.hidden, 'hidden without a clip');
});

await test('clips: split at the cursor, join back, resize cuts', async () => {
  const notes = [{ t: 0, d: 1, p: 60 }, { t: 1.5, d: 1, p: 62 }, { t: 3, d: 1, p: 64 }];
  const c = add('sequencing/clip', 40, 4, { w: 4, params: { notes } });
  app.setCursor(42, 4);
  key('e', { metaKey: true });
  const l = app.project.cubes.get(c.id), r = cubeAt(42, 4);
  assert(l.w === 2 && r && r.id !== c.id && r.w === 2, 'two clips of 2');
  assert(JSON.stringify(l.params.notes.map(n => [n.t, n.d])) === '[[0,1],[1.5,0.5]]', 'left keeps its notes, cut at the line: ' + JSON.stringify(l.params.notes));
  assert(JSON.stringify(r.params.notes.map(n => [n.t, n.p])) === '[[1,64]]', 'right gets the later notes, shifted');
  app.selection = new Set([l.id, r.id]);
  key('j', { metaKey: true });
  const j = app.project.cubes.get(c.id);
  assert(j.w === 4 && !app.project.cubes.has(r.id) && j.params.notes.length === 3, 'joined');
  app.exec('resize', { op: 'resize', id: c.id, w: 3, h: 1 });
  assert(app.project.cubes.get(c.id).params.notes.length === 2, 'resize cuts the note past the edge');
});

await test('clips: a level clip edits points; the ● button arms recording without history', async () => {
  const c = add('sequencing/levelclip', 40, 7, { w: 4, params: { points: [] } });
  app.selection = new Set([c.id]); app.emit('select'); await sleep(20);
  const ecv = doc.querySelector('#clip-editor canvas'), r = ecv.getBoundingClientRect();
  const p = { clientX: r.left + 44 + (r.width - 44) * 0.5, clientY: r.top + r.height / 2 };
  ecv.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 2, ...p }));
  ecv.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 2, ...p })); await sleep(10);
  const pts = app.project.cubes.get(c.id).params.points;
  assert(pts.length === 1 && pts[0][0] === 2, 'point at column 2: ' + JSON.stringify(pts));
  const before = app.history.index;
  app.view.s = 72; await click(40, 7, 0.1, 0.9);
  assert(app.project.cubes.get(c.id).knobs[0] === 1, 'armed');
  assert(app.history.index === before, 'not in the history');
});

await test('⇧T transposes the selection; the cubes keep working sideways; undo', async () => {
  const a = add('oscillators/sine', 30, 10), b = add('filters/onepole', 31, 10);
  app.selection = new Set([a.id, b.id]); cv.focus();
  key('T', { shiftKey: true });
  const A = app.project.cubes.get(a.id), B = app.project.cubes.get(b.id);
  assert(A.tr && B.tr && B.x === 30 && B.y === 11, 'stacked vertically: ' + JSON.stringify([B.x, B.y]));
  assert(app.edges.some(e => e.from === a.id && e.to === b.id && e.out === 'E0' && e.inp === 'W0' && e.ginp === 'N0'), 'sine E feeds the filter from above');
  app.undo();
  assert(!app.project.cubes.get(a.id).tr && app.project.cubes.get(b.id).x === 31, 'undone');
});

await test('a paste event with cubes from another tab pastes them at the cursor', async () => {
  const clip = { w: 1, h: 1, cubes: [{ ...app.newCube('oscillators/sine'), x: 0, y: 0 }] };
  app.selection = new Set(); app.setCursor(30, 14);
  const dt = new win.DataTransfer(); dt.setData('text/plain', JSON.stringify({ cubegridClip: clip }));
  win.dispatchEvent(new win.ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); await sleep(10);
  assert(cubeAt(30, 14) && cubeAt(30, 14).type === 'oscillators/sine', 'pasted the sine');
});

await test('help page: a card per cube; Try it runs the example in the embedded app', async () => {
  const f = doc.createElement('iframe'); f.style.cssText = 'width:1100px;height:700px'; f.src = '../help.html';
  document.body.append(f);
  await new Promise(r => f.addEventListener('load', r, { once: true }));
  for (let i = 0; i < 100 && !f.contentWindow.helpReady; i++) await sleep(50);
  const d = f.contentDocument, { CUBES } = await import('../scripts/cubes/index.js');
  assert(d.querySelectorAll('.cube').length === CUBES.length, 'cards ' + d.querySelectorAll('.cube').length + ' of ' + CUBES.length);
  d.querySelector('#oscillators-sine .try').click();
  let app2 = null;
  for (let i = 0; i < 100 && !(app2 && app2.project.cubes.size); i++) { await sleep(50); const fr = d.querySelector('#oscillators-sine iframe'); app2 = fr && fr.contentWindow.cubeGrid; }
  assert(app2 && [...app2.project.cubes.values()].some(c => c.type === 'oscillators/sine'), 'the example runs in the frame');
  for (let i = 0; i < 40 && !(app2.audio.powered || app2.audio.ctx); i++) await sleep(50);
  assert(app2.audio.ctx, 'the frame started its engine');
  assert(app2.keyboard === true, 'the computer keyboard plays in the frame');
  d.querySelector('#oscillators-saw .try').click(); await sleep(20);
  assert(d.querySelectorAll('.cube iframe').length === 1, 'one live example at a time');
  f.remove();
});

await test('transport buttons play, pause and stop without touching the history', async () => {
  app.newProject(); app.view.s = 72; app.view.ox = 20; app.view.oy = 20;
  add('time/transport', 0, 0);
  const t = cubeAt(0, 0), undo = app.history.index;
  app.setTool('select');
  await click(0, 0, 0.25, 0.6);
  assert(t.knobs[0] === 1, 'play: run = ' + t.knobs[0]);
  await click(0, 0, 0.25, 0.6);
  assert(t.knobs[0] === 2, 'pause: run = ' + t.knobs[0]);
  await click(0, 0, 0.75, 0.6);
  assert(t.knobs[0] === 0, 'stop: run = ' + t.knobs[0]);
  assert(app.history.index === undo, 'not recorded');
});

await test('toolbar hover describes the tool', async () => {
  const b = doc.querySelector('#toolbar button[title^="Wire"]');
  b.dispatchEvent(new win.MouseEvent('mouseenter')); app.emit('hover');
  assert(doc.getElementById('info').textContent.includes('Wire'), 'info shows the wire tool');
  b.dispatchEvent(new win.MouseEvent('mouseleave'));
});

out.push(`\n${out.length - fails.length}/${out.length} passed`, fails.length ? 'RESULT: FAIL' : 'RESULT: PASS');
document.getElementById('out').textContent = out.join('\n');
