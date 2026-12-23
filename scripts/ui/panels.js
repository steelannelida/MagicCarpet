// DOM panels: menu bar, toolbar, engine/CPU, library, history, info and inspector, dialogs.
import { CUBES } from '../cubes/index.js';
import { CATEGORIES, CATEGORY } from '../cubes/categories.js';
import { SIGNALS, signature } from '../cubes/lib.js';
import { defOf, portsOf, knobsOf, paramDefs, inputOf, newCube, resizeRange } from '../model/cube.js';
import { symbolImage, symbolOf, nameOf, hsl, formatKnob, parseValue, noteName } from './draw.js';
import { SHORTCUTS } from './keys.js';
import { icon } from './icons.js';
import * as storage from './storage.js';

const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// Library items: every cube, plus its variants (a cube with preset params).
export function libraryItems() {
  const items = [];
  for (const def of CUBES) {
    if (!def.variants || !def.variants.length) items.push({ type: def.type, name: def.name, params: {}, def });
    else for (const v of def.variants) items.push({ type: def.type, name: v.name, params: v.params || {}, knobs: v.knobs, size: v.size, def, synonyms: v.synonyms, help: v.help });
  }
  return items;
}

export function initPanels(app) {
  initMenu(app); initToolbar(app); initEngine(app); initLibrary(app); initHistory(app); initInfo(app);
  document.getElementById('grid').setAttribute('tabindex', '0');
}

// ---------------------------------------------------------------- menu
function initMenu(app) {
  const a = () => app.actions;
  const menu = app.menu = {
    newProject: () => { if (confirm('Start a new empty project? The current one stays in the autosave until you change the new one.')) app.newProject(); },
    save: () => {
      let name = app.project.name;
      if (!name || name === 'untitled') name = prompt('Save as', 'my patch');
      if (!name) return;
      app.project.name = name; storage.saveProject(name, app.project.toJSON()); app.emit('load'); app.toast(`saved "${name}" in this browser`);
    },
    saveAs: () => { const name = prompt('Save as', app.project.name); if (!name) return; app.project.name = name; storage.saveProject(name, app.project.toJSON()); app.emit('load'); app.toast(`saved "${name}"`); },
    open: () => openDialog(app),
    importFile: async () => { try { app.load(await storage.importFile()); } catch (e) { alert('Could not open the file: ' + e.message); } },
    exportFile: () => storage.exportFile(app.project.toJSON()),
    shortcuts: () => dialog(el('div', {}, el('h3', {}, 'Shortcuts'),
      el('table', {}, SHORTCUTS.map(([k, d]) => el('tr', {}, el('td', {}, el('kbd', {}, k)), el('td', {}, d)))),
      el('div', { class: 'actions' }, el('button', { onclick: closeDialog }, 'Close')))),
  };
  const items = {
    File: [['New', menu.newProject], ['Open…', menu.open], ['Save', menu.save, '⌘S'], ['Save as…', menu.saveAs], '-',
      ['Upload file…', menu.importFile], ['Download file', menu.exportFile], '-', ['Examples', null, '', 'examples']],
    Edit: [['Undo', () => a().undo(), '⌘Z', () => app.history.canUndo()], ['Redo', () => a().redo(), '⇧⌘Z', () => app.history.canRedo()], '-',
      ['Cut', () => a().cut(), '⌘X', () => app.selection.size], ['Copy', () => a().copy(), '⌘C', () => app.selection.size],
      ['Paste', () => a().paste(), '⌘V', () => app.clipboard], ['Duplicate', () => a().duplicate(), '⌘D', () => app.selection.size],
      ['Delete', () => a().delete(), '⌫', () => app.selection.size], '-', ['Select all', () => a().selectAll(), '⌘A'],
      ['Toggle on/off', () => a().toggleOn(), 'O', () => app.selection.size], '-',
      ['Insert column at cursor', () => app.insertLine({ axis: 'x', at: app.cursor.x }), '', () => app.cursor],
      ['Insert row at cursor', () => app.insertLine({ axis: 'y', at: app.cursor.y }), '', () => app.cursor],
      ['Delete column at cursor', () => app.deleteLine({ axis: 'x', at: app.cursor.x }), '', () => app.cursor],
      ['Delete row at cursor', () => app.deleteLine({ axis: 'y', at: app.cursor.y }), '', () => app.cursor], '-',
      ['Transpose selection', () => a().transpose(), '⇧T', () => app.selection.size],
      ['Split clip at cursor', () => app.splitClip(), '⌘E', () => app.cursor], ['Join clips', () => app.joinClips(), '⌘J', () => app.selection.size > 1]],
    View: [['Zoom in', () => a().zoom(1.25), '+'], ['Zoom out', () => a().zoom(0.8), '−'], ['Zoom to fit', () => a().zoomFit(), '0']],
    Help: [['Cube help and examples', () => window.open('help.html', 'cubegrid-help')], ['Shortcuts', menu.shortcuts]],
  };
  const bar = $('#menubar');
  let open = null;
  const close = () => { if (open) open.classList.remove('open'); open = null; };
  for (const [title, list] of Object.entries(items)) {
    const box = el('div', { class: 'items' }), m = el('div', { class: 'menu' }, el('span', {}, title), box);
    const fill = async () => {
      box.textContent = '';
      for (const it of list) {
        if (it === '-') { box.append(el('hr')); continue; }
        const [label, fn, key, enabled, special] = it;
        if (special === 'examples') {
          for (const ex of await storage.listExamples())
            box.append(el('div', { onclick: async () => { close(); app.load(await storage.loadExample(ex.file)); } }, 'Example: ' + ex.name));
          continue;
        }
        const ok = !enabled || enabled();
        box.append(el('div', { class: ok ? '' : 'disabled', onclick: () => { if (!ok) return; close(); fn(); } }, label, key ? el('kbd', {}, key) : null));
      }
    };
    m.firstChild.addEventListener('mousedown', ev => { ev.preventDefault(); if (open === m) close(); else { close(); fill(); m.classList.add('open'); open = m; } });
    m.firstChild.addEventListener('mouseenter', () => { if (open && open !== m) { close(); fill(); m.classList.add('open'); open = m; } });
    bar.append(m);
  }
  window.addEventListener('mousedown', ev => { if (open && !open.contains(ev.target)) close(); });

  app.toast = msg => { const s = $('#status-msg'); if (s) { s.textContent = msg; clearTimeout(app._toast); app._toast = setTimeout(() => (s.textContent = ''), 3000); } };
}

function dialog(content) { const d = $('#dialog'); d.textContent = ''; d.append(el('div', { class: 'box' }, content)); d.hidden = false; }
function closeDialog() { $('#dialog').hidden = true; }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#dialog').hidden) closeDialog(); });

function openDialog(app) {
  const list = storage.listProjects();
  const rows = list.map(p => el('tr', {},
    el('td', {}, p.name), el('td', {}, `${p.cubes} cubes`), el('td', {}, new Date(p.saved).toLocaleString()),
    el('td', {}, el('button', { onclick: () => { closeDialog(); app.load(storage.loadProject(p.name)); } }, 'Open'), ' ',
      el('button', { onclick: () => { if (confirm(`Delete "${p.name}"?`)) { storage.deleteProject(p.name); openDialog(app); } } }, 'Delete'))));
  dialog(el('div', {}, el('h3', {}, 'Projects in this browser'),
    rows.length ? el('table', {}, rows) : el('p', {}, 'No saved projects yet. Use File → Save.'),
    el('div', { class: 'actions' }, el('button', { onclick: () => { closeDialog(); app.menu.importFile(); } }, 'Upload file…'), el('button', { onclick: closeDialog }, 'Cancel'))));
}

// ---------------------------------------------------------------- toolbar
function initToolbar(app) {
  const tb = $('#toolbar');
  // Every toolbar button describes itself in the info panel while hovered.
  const btn = (ic, title, help, onclick) => {
    const b = el('button', { class: 'icon', title, 'aria-label': title, onclick }, icon(ic));
    b.addEventListener('mouseenter', () => { app.toolHover = { title, help }; app.emit('hover'); });
    b.addEventListener('mouseleave', () => { app.toolHover = null; app.emit('hover'); });
    return b;
  };
  const sep = () => el('span', { class: 'sep' });
  const a = () => app.actions;
  tb.append(btn('new', 'New project', 'Start an empty project. The current one stays in the autosave until you change the new one.', () => app.menu.newProject()),
    btn('open', 'Open…', 'Open a project saved in this browser.', () => app.menu.open()),
    btn('save', 'Save (⌘S)', 'Save the project in this browser under its name.', () => app.menu.save()),
    btn('download', 'Download file', 'Download the project as a .json file.', () => app.menu.exportFile()),
    btn('upload', 'Upload file…', 'Open a project from a .json file.', () => app.menu.importFile()), sep());
  const tools = [
    ['select', 'Select', 'V', 'Click selects (Shift adds), drag on empty space selects a rectangle, drag a cube moves the selection. Clicking an empty cell puts the cursor there; paste goes to the cursor. The handle in the corner of a selected cube resizes it, or fills copies along a fixed side.'],
    ['paint', 'Paint', 'B', 'Click or drag to place copies of the brush: the clicked library item, or the selected cube when B is pressed. Alt+click picks a cube as the brush.'],
    ['erase', 'Erase', 'E', 'Click or drag to remove cubes.'],
    ['tile', 'Tile', 'T', 'Drag a rectangle to fill it with copies of the selection (or the brush).'],
    ['wire', 'Wire', 'W', 'Drag a path to lay wires, with turns where it bends. Wires run right and down; drawing over a wire merges into a crossing. Drag back to undo the last cells.'],
    ['insert', 'Insert', 'I', 'Click a grid line to insert an empty column or row there. Connections across it are carried by new wires; stretched cubes grow. Edit menu: delete the column or row at the cursor.'],
    ['pan', 'Pan', 'H', 'Drag to move the view. Also: scroll, Space+drag or middle drag.'],
  ];
  const buttons = {};
  for (const [key, label, k, help] of tools) tb.append(buttons[key] = btn(key, `${label} (${k})`, help, () => app.setTool(key)));
  tb.append(sep());
  const cut = btn('cut', 'Cut (⌘X)', 'Copy the selection and remove it.', () => a().cut()), copy = btn('copy', 'Copy (⌘C)', 'Copy the selection.', () => a().copy());
  const paste = btn('paste', 'Paste (⌘V)', 'Paste at the cursor; if it does not fit there, it follows the pointer until you click.', () => a().paste());
  const undo = btn('undo', 'Undo (⌘Z)', 'Undo the last edit.', () => app.undo()), redo = btn('redo', 'Redo (⇧⌘Z)', 'Redo the edit undone last.', () => app.redo());
  tb.append(cut, copy, paste, sep(), undo, redo, sep());
  const kbd = btn('keys', 'Computer keyboard (M)', 'The computer keyboard plays notes into Keyboard cubes: A row = white keys, W E T Y U O P = black keys, Z/X octave, C/V velocity.', () => app.toggleKeyboard());
  tb.append(kbd, el('span', { id: 'kbd-state' }), sep());
  const name = el('input', { id: 'name', type: 'text', title: 'Project name', onchange: () => { app.project.name = name.value || 'untitled'; app.save(); } });
  tb.append(name, el('span', { id: 'brush-label', style: 'color:var(--dim)' }), el('span', { id: 'status-msg', style: 'color:var(--accent);margin-left:8px' }));
  const update = () => {
    for (const [k, b] of Object.entries(buttons)) b.classList.toggle('active', app.tool === k);
    undo.disabled = !app.history.canUndo(); redo.disabled = !app.history.canRedo();
    cut.disabled = copy.disabled = !app.selection.size; paste.disabled = !app.clipboard;
    kbd.classList.toggle('active', app.keyboard);
    $('#kbd-state').textContent = app.keyboard ? `oct ${app.kbd.octave} · vel ${app.kbd.velocity}` : '';
    if (document.activeElement !== name) name.value = app.project.name;
    $('#brush-label').textContent = app.tool === 'paint' || app.tool === 'tile' ? (app.brush ? 'brush: ' + app.brush.name : 'brush: pick a library item') : app.placing ? 'click to place, Esc to cancel' : '';
  };
  app.on(w => { if (w !== 'stats' && w !== 'hover' && w !== 'live') update(); });
}

function initEngine(app) {
  const btn = $('#power'), cpu = $('#cpu');
  btn.onclick = () => app.power(!app.audio.powered);
  app.on(w => {
    if (w === 'power') { btn.classList.toggle('on', app.audio.powered); btn.title = 'Audio engine: ' + (app.engineState || 'off'); if (!app.audio.powered) app.stats = null; }
    if (w === 'stats' || w === 'power') {
      const pct = app.audio.powered ? Math.round(app.cpu * 100) : null;
      cpu.querySelector('b').textContent = pct === null ? 'CPU –' : `CPU ${pct}%`;
      cpu.style.setProperty('--load', (pct || 0) + '%'); cpu.classList.toggle('hot', pct > 70);
    }
  });
}

// ---------------------------------------------------------------- library
function initLibrary(app) {
  const lib = $('#library'), search = $('#search');
  const openCats = new Set(storage.prefs().openCats || CATEGORIES.map(c => c.key));
  const items = libraryItems();
  const nodes = [];
  for (const cat of CATEGORIES) {
    const catItems = items.filter(it => it.def.category === cat.key);
    if (!catItems.length) continue;
    const tiles = el('div', { class: 'tiles' });
    const det = el('details', { open: openCats.has(cat.key) }, el('summary', {}, el('b', { style: `background:${hsl(cat.hue, 45, 40)}` }), cat.name), tiles);
    det.addEventListener('toggle', () => { det.open ? openCats.add(cat.key) : openCats.delete(cat.key); storage.setPref('openCats', [...openCats]); });
    for (const it of catItems) {
      const tmp = newCube(it.type, { params: it.params, knobs: it.knobs, ...it.size });
      const node = el('div', { class: 'item', title: it.name, 'data-name': it.name, style: `--hue:${cat.hue}` },
        el('img', { src: symbolImage(symbolOf(it.def, tmp), hsl(cat.hue, 70, 72)).src, alt: it.name }));
      node.item = it;
      node.search = [it.name, it.def.name, it.def.type, cat.name, it.def.help, ...(it.def.synonyms || []), ...(it.synonyms || [])].join(' ').toLowerCase();
      node.addEventListener('pointerdown', ev => startLibraryDrag(app, it, ev));
      node.addEventListener('mouseenter', () => { app.libHover = it; app.emit('hover'); });
      node.addEventListener('mouseleave', () => { app.libHover = null; app.emit('hover'); });
      tiles.append(node); nodes.push({ node, det });
    }
    lib.append(det);
  }
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    const shown = new Set();
    for (const { node, det } of nodes) { const hit = !q || q.split(/\s+/).every(w => node.search.includes(w)); node.classList.toggle('hidden', !hit); if (hit) shown.add(det); }
    for (const det of lib.querySelectorAll('details')) { det.classList.toggle('hidden', !shown.has(det)); if (q && shown.has(det)) det.open = true; }
    app.historyFilter = q; app.emit('change');
  });
  app.on(() => { for (const { node } of nodes) node.classList.toggle('brush', !!app.brush && !app.brush.cube && app.brush.type === node.item.type && JSON.stringify(app.brush.params) === JSON.stringify(node.item.params) && JSON.stringify(app.brush.knobs) === JSON.stringify(node.item.knobs)); });
}

// Drag a library item onto the grid to place one cube; a click picks it as the paint brush.
function startLibraryDrag(app, item, ev) {
  ev.preventDefault();
  const cv = $('#grid'), x0 = ev.clientX, y0 = ev.clientY;
  let moved = false;
  const clip = () => { const c = newCube(item.type, { params: item.params, knobs: item.knobs, ...item.size }); c.x = 0; c.y = 0; return { w: c.w, h: c.h, cubes: [c] }; };
  const over = e => { const b = cv.getBoundingClientRect(); return e.clientX >= b.left && e.clientX < b.right && e.clientY >= b.top && e.clientY < b.bottom ? { px: e.clientX - b.left, py: e.clientY - b.top } : null; };
  const move = e => {
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 4) moved = true;
    const p = over(e);
    if (moved && p) { const cell = app.view.cellAt(p.px, p.py), cl = clip(); const cubes = cl.cubes.map(c => ({ ...c, x: cell.x, y: cell.y })); app.overlay = { ghosts: cubes.map(c => ({ ...c, ok: app.fits(cubes) })) }; }
    else if (moved) app.overlay = null;
  };
  const up = e => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    app.overlay = null;
    const p = over(e);
    if (moved && p) { if (app.place(clip(), app.view.cellAt(p.px, p.py), `add ${item.name}`)) app.emit('select'); }
    else if (!moved) { app.setBrush({ type: item.type, params: item.params, knobs: item.knobs, size: item.size, name: item.name }); app.setTool('paint'); }
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

// ---------------------------------------------------------------- history
function initHistory(app) {
  const box = $('#history'), ol = box.querySelector('ol'), count = box.querySelector('summary small');
  box.open = !!storage.prefs().historyOpen;
  box.addEventListener('toggle', () => { storage.setPref('historyOpen', box.open); });
  const render = () => {
    count.textContent = app.history.index + '/' + app.history.entries.length;
    ol.textContent = '';
    const q = app.historyFilter || '';
    const base = el('li', { class: app.history.index === 0 ? 'current' : '', onclick: () => app.jumpTo(0) }, '· opened ' + app.project.name);
    ol.append(base);
    app.history.entries.forEach((e, i) => {
      const li = el('li', { class: (i + 1 === app.history.index ? 'current ' : '') + (i >= app.history.index ? 'undone' : ''), onclick: () => app.jumpTo(i + 1) }, e.label);
      if (q && !q.split(/\s+/).every(w => e.label.toLowerCase().includes(w))) li.classList.add('hidden');
      ol.append(li);
    });
    const cur = ol.querySelector('.current'); if (cur) cur.scrollIntoView({ block: 'nearest' });
  };
  app.on(w => { if (w === 'change' || w === 'load') render(); });
}

// ---------------------------------------------------------------- info + inspector
function initInfo(app) {
  const info = $('#info'), insp = $('#inspector');
  let shown = null, inspFor = null;
  const describe = (def, c, title) => {
    const cat = CATEGORY[def.category];
    const ports = c ? portsOf(c) : null;
    const portList = [];
    if (ports) for (const side of ['W', 'N', 'E', 'S']) ports[side].forEach((p, i) => {
      if (!p) return;
      const t = p.type.startsWith('same:') ? 'same as ' + p.type.slice(5) : p.type;
      const hue = SIGNALS[p.type] ? SIGNALS[p.type].hue : 0, sat = SIGNALS[p.type] && p.type !== 'any' ? 80 : 0;
      portList.push(el('span', {}, el('b', { style: `background:${hsl(hue, sat, 60)}` }), `${side}${i}${p.name ? ' ' + p.name : ''}: ${t}${p.enabled === false ? ' (off by default)' : ''}`));
    });
    const toggle = def.toggle ? ` · on/off: ${def.toggle}` : '';
    info.textContent = '';
    info.append(el('h3', {}, title || nameOf(def, c), el('small', {}, `${cat ? cat.name : def.category} · ${def.type}${c ? ` · ${c.w}×${c.h}` : ''}${ports ? ' · ' + signature(ports) : ''}${toggle}`)),
      el('p', {}, def.help, ' ', el('a', { href: 'help.html#' + def.type.replace('/', '-'), target: 'cubegrid-help', class: 'help-link' }, 'help & example ↗')), el('div', { class: 'ports' }, portList));
  };
  const renderInfo = () => {
    const sel = app.selection.size === 1 ? app.project.cubes.get([...app.selection][0]) : null;
    let key, fn;
    if (app.toolHover) { const t = app.toolHover; key = 'tool:' + t.title; fn = () => { info.textContent = ''; info.append(el('h3', {}, t.title), el('p', {}, t.help)); }; }
    else if (app.libHover) { const it = app.libHover; key = 'lib:' + it.type + JSON.stringify(it.params) + JSON.stringify(it.knobs); fn = () => describe(it.def, newCube(it.type, { params: it.params, knobs: it.knobs, ...it.size }), it.name); }
    else if (app.hover && app.hover.c) { const c = app.hover.c; key = 'c:' + c.id + JSON.stringify(c.params) + c.w + c.h; fn = () => describe(defOf(c.type), c); }
    else if (sel) { key = 'c:' + sel.id + JSON.stringify(sel.params) + sel.w + sel.h; fn = () => describe(defOf(sel.type), sel); }
    else if (app.selection.size > 1) { key = 'multi' + app.selection.size; fn = () => { info.textContent = ''; info.append(el('h3', {}, `${app.selection.size} cubes selected`)); }; }
    else { key = 'none'; fn = () => { info.textContent = ''; info.append(el('p', {}, 'Hover or select a cube to see what it does. Pick cubes from the library on the left: click to paint, or drag onto the grid.')); }; }
    if (key !== shown) { shown = key; fn(); }
  };
  const renderInspector = (force) => {
    const c = app.selection.size === 1 ? app.project.cubes.get([...app.selection][0]) : null;
    const key = c ? c.id : null;
    if (!force && key === inspFor && (!c || insp.contains(document.activeElement))) return;
    inspFor = key; insp.textContent = '';
    if (!c) return;
    const def = defOf(c.type), label = (s) => `${def.name}: ${s}`;
    const row = (name, input) => el('div', { class: 'row' }, el('label', { title: name }, name), input);
    const grid = el('div', { class: 'grid' });
    grid.append(row('on', el('input', { type: 'checkbox', checked: c.on, onchange: e => app.exec(label(e.target.checked ? 'on' : 'off'), { op: 'setOn', id: c.id, value: e.target.checked }) })));
    if (def.resize) {
      const rr = resizeRange(c);
      const size = (dim) => el('input', { type: 'number', value: c[dim], min: (rr[dim] || [c[dim]])[0], max: (rr[dim] || [c[dim]])[1], disabled: !rr[dim], onchange: e => {
        const w = dim === 'w' ? +e.target.value : c.w, h = dim === 'h' ? +e.target.value : c.h;
        if (app.project.free(c.x, c.y, w, h, new Set([c.id]))) app.exec(label(`resize ${w}×${h}`), { op: 'resize', id: c.id, w, h }); else { app.toast('no room to resize'); renderInspector(true); }
      } });
      grid.append(row('size', el('span', {}, size('w'), ' × ', size('h'))));
    }
    for (const p of paramDefs(c)) {
      if (p.type === 'data') continue;                       // edited elsewhere (the clip editor)
      let input;
      const set = v => app.exec(label(`${p.name} = ${v}`), { op: 'setParam', id: c.id, key: p.key, value: v });
      if (p.type === 'enum') input = el('select', { onchange: e => set(p.options.find(o => String(o.value) === e.target.value).value) },
        p.options.map(o => el('option', { value: o.value, selected: o.value === c.params[p.key] }, o.label || o.value)));
      else if (p.type === 'bool') input = el('input', { type: 'checkbox', checked: !!c.params[p.key], onchange: e => set(e.target.checked) });
      else input = el('input', { type: 'number', value: c.params[p.key], min: p.min, max: p.max, step: p.step || 'any', onchange: e => set(+e.target.value) });
      grid.append(row(p.name, input));
    }
    const knobs = knobsOf(c);
    if (knobs.some(k => k.ui !== 'none' && !k.bake)) grid.append(el('h4', {}, 'knobs'));
    knobs.forEach((k, i) => {
      if (k.ui === 'none' || k.bake) return;                 // set by buttons, or a drag baked into the content
      const input = el('input', { type: 'text', value: k.unit === 'note' ? noteName(c.knobs[i]) : formatKnob({ ...k, fmt: null, unit: '' }, c.knobs[i]), onchange: e => {
        let v = parseValue(e.target.value, k);
        if (v === null) { renderInspector(true); return; }
        if (!k.soft && isFinite(v)) v = Math.min(k.max, Math.max(k.min, v));
        app.exec(label(`${k.name || 'knob'} = ${formatKnob(k, v)}`), { op: 'setKnob', id: c.id, i, value: v });
      } });
      grid.append(row(`${k.name || 'knob ' + i}${k.unit && k.unit !== 'note' ? ' (' + k.unit + ')' : ''}`, input));
    });
    const ports = portsOf(c), ins = [];
    ports.W.forEach((p, i) => ins.push('W' + i)); ports.N.forEach((p, j) => ins.push('N' + j));
    const connected = ins.filter(n => app.edgeInto.has(c.id + ':' + n) || (ports[n[0]][+n.slice(1)] || {}).enabled === false);
    if (connected.length) grid.append(el('h4', {}, 'inputs'));
    for (const n of connected) {
      const s = inputOf(c, n, ports);
      grid.append(row(n + (app.edgeInto.has(c.id + ':' + n) ? '' : ' (not connected)'), el('span', {},
        el('input', { type: 'checkbox', checked: s.enabled, title: 'enabled', onchange: e => app.exec(label(`${n} ${e.target.checked ? 'enabled' : 'muted'}`), { op: 'setInput', id: c.id, port: n, enabled: e.target.checked }) }),
        ' gain ', el('input', { type: 'number', step: 0.05, value: s.gain, style: 'width:70px', onchange: e => app.exec(label(`${n} gain ${e.target.value}`), { op: 'setInput', id: c.id, port: n, gain: +e.target.value }) }))));
    }
    insp.append(grid);
  };
  app.on(w => { renderInfo(); if (w !== 'hover' && w !== 'stats') renderInspector(w === 'change' || w === 'load'); });
}
