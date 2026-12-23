// Pointer interaction on the grid: tools (select, paint, erase, tile, wire, insert, pan) and direct manipulation
// (knobs, input gain, on/off, move, resize/fill, placing pasted cubes).
import { newCube, newId, clone, knobsOf, inputOf, portsOf, defOf, paramDefs as paramDefsOf } from '../model/cube.js';
import { knobFraction, fromFraction, parseValue, formatKnob, noteName } from './draw.js';
import { LOD } from './view.js';

const DRAG_PX = 4;
const isWire = c => c.type === 'routing/through';

export function initTools(app) {
  const cv = document.getElementById('grid'), view = app.view;
  let drag = null, space = false;
  const local = ev => { const b = cv.getBoundingClientRect(); return { px: ev.clientX - b.left, py: ev.clientY - b.top }; };

  // ---- helpers shared with keys/panels
  app.newCube = newCube;
  app.cubesAt = (cubes, dx, dy) => cubes.map(c => ({ ...c, x: c.x + dx, y: c.y + dy }));
  // Where cubes may go: on empty cells, or over wires (a non-wire cube replaces the wires it covers).
  app.placement = (cubes, ignore) => {
    const replace = new Set();
    for (const c of cubes) for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) {
      const o = app.project.at(c.x + i, c.y + j);
      if (!o || (ignore && ignore.has(o.c.id))) continue;
      if (isWire(o.c) && !isWire(c)) replace.add(o.c.id); else return { ok: false, replace: [] };
    }
    return { ok: true, replace: [...replace] };
  };
  app.fits = (cubes, ignore) => app.placement(cubes, ignore).ok;
  const removals = ids => ids.map(id => ({ op: 'remove', id }));
  app.setCursor = (x, y) => { app.cursor = { x, y }; app.emit('cursor'); };
  app.copySelection = () => {
    const ids = app.selection, b = app.project.bounds(ids);
    if (!b) return null;
    return { w: b.w, h: b.h, cubes: [...ids].map(id => { const c = clone(app.project.cubes.get(id)); c.x -= b.x; c.y -= b.y; return c; }) };
  };
  app.startPlacing = clip => { if (clip && clip.cubes.length) { app.placing = clip; app.emit('tool'); } };
  // Brush template from a library item or a cube.
  app.brushCube = () => {
    const b = app.brush;
    if (!b) return null;
    return b.cube ? clone(b.cube) : newCube(b.type, { params: b.params, knobs: b.knobs, ...b.size });
  };

  // ---- placing (paste/duplicate/library drop)
  function placeGhosts(clip, cell) {
    const cubes = clip.cubes.map(c => ({ ...c, x: c.x + cell.x, y: c.y + cell.y }));
    const { ok, replace } = app.placement(cubes);
    return { cubes, ok, replace, ghosts: cubes.map(c => ({ ...c, ok })) };
  }
  function place(clip, cell, label) {
    const { cubes, ok, replace } = placeGhosts(clip, cell);
    if (!ok) return false;
    const fresh = cubes.map(c => ({ ...clone(c), id: newId() }));
    app.exec(label, { op: 'batch', cmds: [...removals(replace), ...fresh.map(cube => ({ op: 'add', cube }))] });
    // like text: a paste leaves nothing selected and the cursor just after it; a drop from the library selects the cube
    if (label === 'paste') { app.selection = new Set(); app.setCursor(cell.x + clip.w, cell.y); }
    else { app.selection = new Set(fresh.map(c => c.id)); app.setCursor(cell.x, cell.y); }
    return true;
  }
  app.place = place;

  // ---- knob editing by typing
  const edit = document.getElementById('knob-edit');
  app.editKnob = (c, i) => {
    const k = knobsOf(c)[i], r = view.cellRect(c, k.cell[0], k.cell[1]), [a, b] = k.part || [0, 1];
    edit.hidden = false;
    Object.assign(edit.style, { left: r.x + r.s * a + 4 + 'px', top: r.y + r.s * 0.4 + 'px', width: Math.max(36, r.s * (b - a) - 8) + 'px' });
    edit.value = k.ui === 'staff' && k.unit === 'note' ? noteName(c.knobs[i]) : formatKnob({ ...k, fmt: null, unit: '' }, c.knobs[i]);
    edit.focus(); edit.select();
    edit.onkeydown = ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        const v = parseValue(edit.value, k);
        if (v !== null && k.bake) app.exec(`${defOf(c.type).name}: ${k.name} ${v > 0 ? '+' : ''}${v}`, { op: 'batch', cmds: bakeCmds(c, i, clampKnob(k, v) - c.knobs[i]) });
        else if (v !== null) app.exec(`${defOf(c.type).name}: ${k.name || 'knob'} = ${formatKnob(k, v)}`, { op: 'setKnob', id: c.id, i, value: k.soft ? v : clampKnob(k, v) });
        edit.hidden = true; cv.focus();
      } else if (ev.key === 'Escape') { edit.hidden = true; cv.focus(); }
    };
    edit.onblur = () => { edit.hidden = true; };
  };
  // Input gain has no limits: dragging is pseudo-logarithmic (gain = A·sinh(px/B)), fine near 0, about ±1 at 100 px and ±200 at 400 px.
  const GA = 0.357, GB = 57;
  const gainToPx = g => GB * Math.asinh(g / GA);
  const pxToGain = u => { const g = GA * Math.sinh(u / GB); return Math.abs(g) < 0.005 ? 0 : +g.toPrecision(3); };
  // A baked knob change: the cube's bake() turns it into a content change, and the knob stays at its default.
  const bakeCmds = (c, i, delta) => {
    const def = defOf(c.type), k = knobsOf(c)[i], patch = def.bake(c, delta);
    return [...Object.entries(patch).map(([key, value]) => ({ op: 'setParam', id: c.id, key, value })), { op: 'setKnob', id: c.id, i, value: k.def }];
  };
  const clampKnob = (k, v) => (isFinite(v) ? Math.min(k.max, Math.max(k.min, v)) : v);
  const snap = (k, v, fine) => {
    if (k.scale === 'int') return Math.round(v);
    const q = (k.step || 0) * (fine ? 0.1 : 1);
    return q ? Number((Math.round(v / q) * q).toFixed(6)) : v;
  };

  // ---- pointer
  cv.addEventListener('pointerdown', ev => {
    cv.focus();
    const { px, py } = local(ev), cell = view.cellAt(px, py);
    if (app.placing) {
      if (ev.button === 0) { if (place(app.placing, cell, 'paste')) { app.placing = null; app.overlay = null; app.emit('tool'); } }
      else { app.placing = null; app.overlay = null; }
      return;
    }
    if (ev.button === 1 || space || app.tool === 'pan' || (ev.button === 0 && ev.altKey && app.tool === 'select' && view.hit(px, py).kind === 'empty')) {
      drag = { kind: 'pan', px, py, ox: view.ox, oy: view.oy };
    } else if (ev.button !== 0) return;
    else {
      const h = view.hit(px, py);
      if (app.tool === 'select') drag = startSelect(h, ev, px, py);
      else if (app.tool === 'paint') {
        if (ev.altKey && h.c) { app.setBrush({ cube: clone(h.c), name: defOf(h.c.type).name }); return; }
        drag = { kind: 'paint', cmds: [], invs: [] }; paintAt(cell);
      } else if (app.tool === 'erase') { drag = { kind: 'erase', cmds: [], invs: [] }; eraseAt(cell); }
      else if (app.tool === 'tile') drag = { kind: 'tile', x0: cell.x, y0: cell.y };
      else if (app.tool === 'wire') { drag = { kind: 'wire', path: [{ x: cell.x, y: cell.y }], bad: false }; wireOverlay(drag); }
      else if (app.tool === 'insert') { insertAtLine(lineAt(px, py)); return; }
    }
    if (drag) try { cv.setPointerCapture(ev.pointerId); } catch {}
  });

  function press(c, b) {
    if (b.knob !== undefined && c.knobs[b.knob] !== b.value) app.applyLive({ op: 'setKnob', id: c.id, i: b.knob, value: b.value });
    if (b.event) app.audio.sendCmd({ op: 'event', id: c.id, data: b.event });
  }

  function startSelect(h, ev, px, py) {
    const base = { px, py, moved: false };
    if (h.kind === 'input') {
      const set = inputOf(h.c, h.port);
      return { ...base, kind: 'gain', c: h.c, port: h.port, g0: set.gain, gain: set.gain, u: gainToPx(set.gain), enabled: set.enabled };
    }
    if (h.kind === 'button') {                                   // cube buttons: live, not undoable (play, stop...)
      const b = h.b, live = view.live(h.c.id, (b.scrub || {}).port);
      press(h.c, b);
      return b.scrub ? { ...base, kind: 'scrub', c: h.c, b, t0: live ? live.last : 0 } : null;
    }
    if (h.kind === 'led') { app.exec(`${h.def.name}: ${h.c.on ? 'off' : 'on'}`, { op: 'setOn', id: h.c.id, value: !h.c.on }); return null; }
    if (h.c && !ev.shiftKey && !app.selection.has(h.c.id)) { app.selection = new Set([h.c.id]); app.emit('select'); }
    if (h.c) app.setCursor(h.c.x, h.c.y);
    if ((ev.metaKey || ev.ctrlKey) && h.def.shift && (h.kind === 'knob' || h.kind === 'body'))       // ⌘+drag sideways: shift the content in time
      return { ...base, kind: 'shift', c: h.c, def: h.def, p0: clone(h.c.params), dt: 0 };
    if (h.kind === 'knob') {
      const v = h.c.knobs[h.i], k = h.k;
      // dragging a staff moves the same knob of every selected cube of that type by the same amount (group transpose)
      const group = k.ui === 'staff' ? [...app.selection].map(id => app.project.cubes.get(id)).filter(o => o.id !== h.c.id && o.type === h.c.type && isFinite(o.knobs[h.i])).map(o => ({ id: o.id, v0: o.knobs[h.i] })) : [];
      const start = isFinite(v) ? v : v > 0 ? k.max : k.min;
      return { ...base, kind: 'knob', c: h.c, i: h.i, k, v0: v, raw: k.scale === 'log' ? knobFraction(k, start) : start, value: v, group };
    }
    if (h.kind === 'resize') return { ...base, kind: 'resize', c: h.c, def: h.def };
    if (h.kind === 'body') {
      if (ev.shiftKey) { app.selection.has(h.c.id) ? app.selection.delete(h.c.id) : app.selection.add(h.c.id); app.emit('select'); return null; }
      return { ...base, kind: 'move', cell: h.cell };
    }
    if (!ev.shiftKey && app.selection.size) { app.selection = new Set(); app.emit('select'); }
    return { ...base, kind: 'rect', x0: h.cell.x, y0: h.cell.y, add: ev.shiftKey };
  }

  function paintAt(cell) {
    const t = app.brushCube();
    if (!t) return;
    const cube = { ...t, id: newId(), x: cell.x, y: cell.y };
    const { ok, replace } = app.placement([cube]);
    if (!ok) return;
    for (const cmd of [...removals(replace), { op: 'add', cube }]) { drag.cmds.push(cmd); drag.invs.push(app.applyLive(cmd)); }
  }
  function eraseAt(cell) {
    const o = app.project.at(cell.x, cell.y);
    if (!o) return;
    const cmd = { op: 'remove', id: o.c.id };
    drag.cmds.push(cmd); drag.invs.push(app.applyLive(cmd));
  }
  const rectOf = (x0, y0, x1, y1) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0) + 1, h: Math.abs(y1 - y0) + 1 });

  cv.addEventListener('pointermove', ev => {
    const { px, py } = local(ev), cell = view.cellAt(px, py);
    if (!drag) { hover(px, py, cell); return; }
    const moved = Math.hypot(px - drag.px, py - drag.py) > DRAG_PX;
    if (moved) drag.moved = true;
    switch (drag.kind) {
      case 'pan': view.ox = drag.ox + px - drag.px; view.oy = drag.oy + py - drag.py; break;
      case 'rect': app.overlay = { rect: rectOf(drag.x0, drag.y0, cell.x, cell.y) }; break;
      case 'tile': app.overlay = { rect: rectOf(drag.x0, drag.y0, cell.x, cell.y) }; break;
      case 'paint': paintAt(cell); break;
      case 'erase': eraseAt(cell); break;
      case 'move': {
        if (!drag.moved) break;
        const dx = cell.x - drag.cell.x, dy = cell.y - drag.cell.y;
        const copy = ev.altKey;                                   // Alt+drag copies (the originals stay)
        const cubes = [...app.selection].map(id => app.project.cubes.get(id)).map(c => ({ ...c, x: c.x + dx, y: c.y + dy }));
        const { ok, replace } = app.placement(cubes, copy ? null : app.selection);
        drag.dx = dx; drag.dy = dy; drag.ok = ok; drag.replace = replace; drag.copy = copy;
        app.overlay = { ghosts: cubes.map(c => ({ ...c, ok })) };
        break;
      }
      case 'resize': drag.plan = resizePlan(drag.c, cell); app.overlay = { ghosts: drag.plan.ghosts }; break;
      case 'wire': wireTo(drag, cell); wireOverlay(drag); break;
      case 'knob': {
        if (!drag.moved) break;
        const k = drag.k, dy = drag.py - py; drag.py = py; drag.px = px; drag.moved = true;
        const fine = ev.shiftKey ? 0.1 : 1;
        if (k.scale === 'log') drag.raw = Math.min(1, Math.max(0, drag.raw + dy / 200 * fine));
        else if (k.ui === 'staff') drag.raw = drag.raw + dy / 6 * fine;
        else if (k.px) drag.raw = drag.raw + dy / k.px * fine;
        else drag.raw = drag.raw + dy / 200 * (k.max - k.min) * fine;
        if (k.scale !== 'log' && !k.soft) drag.raw = Math.min(k.max, Math.max(k.min, drag.raw));
        let v = k.scale === 'log' ? fromFraction(k, drag.raw) : drag.raw;
        v = snap(k, v, ev.shiftKey);
        if (k.scale === 'log') v = Math.min(k.max, Math.max(k.min, v));
        if (v !== drag.value) {
          drag.value = v; app.applyLive({ op: 'setKnob', id: drag.c.id, i: drag.i, value: v });
          for (const o of drag.group) app.applyLive({ op: 'setKnob', id: o.id, i: drag.i, value: clampKnob(k, o.v0 + v - drag.v0) });
        }
        break;
      }
      case 'shift': {                                             // in quarter columns (Shift: 1/16)
        if (!drag.moved) break;
        const q = ev.shiftKey ? 1 / 16 : 1 / 4, dt = Math.round((px - drag.px) / view.s / q) * q;
        if (dt !== drag.dt) {
          drag.dt = dt;
          const patch = drag.def.shift({ ...drag.c, params: drag.p0 }, dt);
          for (const [key, value] of Object.entries(patch)) app.applyLive({ op: 'setParam', id: drag.c.id, key, value });
        }
        break;
      }
      case 'gain': {
        if (!drag.moved) break;
        const dy = drag.py - py; drag.py = py; drag.px = px; drag.moved = true;
        drag.u += dy * (ev.shiftKey ? 0.1 : 1);
        drag.gain = pxToGain(drag.u);
        app.applyLive({ op: 'setInput', id: drag.c.id, port: drag.port, gain: drag.gain });
        break;
      }
    }
  });

  cv.addEventListener('pointerup', ev => {
    if (!drag) return;
    const d = drag; drag = null;
    const { px, py } = local(ev), cell = view.cellAt(px, py);
    switch (d.kind) {
      case 'rect': {
        const r = rectOf(d.x0, d.y0, cell.x, cell.y);
        const sel = d.add ? new Set(app.selection) : new Set();
        for (const c of app.project.cubes.values()) if (c.x < r.x + r.w && c.x + c.w > r.x && c.y < r.y + r.h && c.y + c.h > r.y) sel.add(c.id);
        if (d.moved || d.add) app.selection = sel;
        if (!d.moved && !d.add) app.setCursor(cell.x, cell.y);
        else if (d.moved) app.setCursor(r.x, r.y);
        app.overlay = null; app.emit('select');
        break;
      }
      case 'move':
        app.overlay = null;
        if (d.moved && d.ok && d.copy && (d.dx || d.dy)) {
          const fresh = [...app.selection].map(id => { const c = clone(app.project.cubes.get(id)); return { ...c, id: newId(), x: c.x + d.dx, y: c.y + d.dy }; });
          app.exec(`copy ${fresh.length > 1 ? fresh.length + ' cubes' : defOf(fresh[0].type).name}`, { op: 'batch', cmds: [...removals(d.replace), ...fresh.map(cube => ({ op: 'add', cube }))] });
          app.selection = new Set(fresh.map(c => c.id));
          if (app.cursor) app.setCursor(app.cursor.x + d.dx, app.cursor.y + d.dy);
        } else if (d.moved && d.ok && (d.dx || d.dy)) {
          const cmds = [...app.selection].map(id => { const c = app.project.cubes.get(id); return { op: 'move', id, x: c.x + d.dx, y: c.y + d.dy }; });
          app.exec(cmds.length > 1 ? `move ${cmds.length} cubes` : `move ${defOf(app.project.cubes.get(cmds[0].id).type).name}`, { op: 'batch', cmds: [...removals(d.replace), ...cmds] });
          if (app.cursor) app.setCursor(app.cursor.x + d.dx, app.cursor.y + d.dy);
        } else if (!d.moved) { const o = app.project.at(d.cell.x, d.cell.y); if (o) { app.selection = new Set([o.c.id]); app.emit('select'); } }
        break;
      case 'resize':
        app.overlay = null;
        if (d.plan && d.plan.cmds.length) app.exec(d.plan.label, { op: 'batch', cmds: d.plan.cmds });
        break;
      case 'wire':
        app.overlay = null;
        commitWire(d);
        break;
      case 'knob':
        if (d.moved && d.value !== d.v0 && d.k.bake) {             // e.g. a clip's transpose: written into the content
          const all = [{ id: d.c.id, v0: d.v0 }, ...d.group];
          for (const o of all) app.applyLive({ op: 'setKnob', id: o.id, i: d.i, value: o.v0 });
          app.exec(`${defOf(d.c.type).name}: ${d.k.name} ${d.value - d.v0 > 0 ? '+' : ''}${+(d.value - d.v0).toFixed(2)}${all.length > 1 ? ` on ${all.length} cubes` : ''}`,
            { op: 'batch', cmds: all.flatMap(o => bakeCmds(app.project.cubes.get(o.id), d.i, d.value - d.v0)) });
        } else if (d.moved && d.value !== d.v0) {
          const name = `${defOf(d.c.type).name}: ${d.k.name || 'knob'}`;
          if (!d.group.length) app.record(`${name} = ${formatKnob(d.k, d.value)}`, { op: 'setKnob', id: d.c.id, i: d.i, value: d.value }, { op: 'setKnob', id: d.c.id, i: d.i, value: d.v0 });
          else {
            const all = [{ id: d.c.id, v0: d.v0 }, ...d.group], delta = d.value - d.v0;
            app.record(`${name} ${delta > 0 ? '+' : ''}${+delta.toFixed(2)} on ${all.length} cubes`,
              { op: 'batch', cmds: all.map(o => ({ op: 'setKnob', id: o.id, i: d.i, value: o.id === d.c.id ? d.value : clampKnob(d.k, o.v0 + delta) })) },
              { op: 'batch', cmds: all.map(o => ({ op: 'setKnob', id: o.id, i: d.i, value: o.v0 })) });
          }
        } else if (!d.moved && d.k.ui === 'staff' && app.selection.size > 1) { app.selection = new Set([d.c.id]); app.emit('select'); }
        break;
      case 'shift':
        if (d.moved && d.dt) {
          const patch = d.def.shift({ ...d.c, params: d.p0 }, d.dt), keys = Object.keys(patch);
          app.record(`${defOf(d.c.type).name}: shift ${d.dt > 0 ? '+' : ''}${d.dt}`,
            { op: 'batch', cmds: keys.map(key => ({ op: 'setParam', id: d.c.id, key, value: patch[key] })) },
            { op: 'batch', cmds: keys.map(key => ({ op: 'setParam', id: d.c.id, key, value: d.p0[key] })) });
        }
        break;
      case 'gain':
        if (d.moved) app.record(`input ${d.port} gain ${d.gain}`, { op: 'setInput', id: d.c.id, port: d.port, gain: d.gain }, { op: 'setInput', id: d.c.id, port: d.port, gain: d.g0 });
        else app.exec(`input ${d.port} ${d.enabled ? 'muted' : 'enabled'}`, { op: 'setInput', id: d.c.id, port: d.port, enabled: !d.enabled });
        break;
      case 'paint': case 'erase':
        if (d.cmds.length) app.record(d.kind === 'paint' ? `paint ${d.cmds.length} × ${app.brush ? app.brush.name : ''}` : `erase ${d.cmds.length}`,
          { op: 'batch', cmds: d.cmds }, { op: 'batch', cmds: d.invs.slice().reverse() });
        break;
      case 'tile': {
        app.overlay = null;
        tile(rectOf(d.x0, d.y0, cell.x, cell.y));
        break;
      }
    }
    app.emit('select');
  });

  // Fill a rectangle with copies of the selection (or the brush), skipping copies that do not fit.
  function tile(r) {
    const pattern = app.selection.size ? app.copySelection() : app.brush ? { w: 0, h: 0, cubes: [app.brushCube()] } : null;
    if (!pattern) return;
    if (!pattern.w) { const c = pattern.cubes[0]; c.x = 0; c.y = 0; pattern.w = c.w; pattern.h = c.h; }
    const cmds = [];
    const taken = new Set();
    for (let ty = r.y; ty + pattern.h <= r.y + r.h; ty += pattern.h)
      for (let tx = r.x; tx + pattern.w <= r.x + r.w; tx += pattern.w) {
        const cubes = pattern.cubes.map(c => ({ ...clone(c), id: newId(), x: c.x + tx, y: c.y + ty }));
        const fits = cubes.every(c => { for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) if (!app.project.free(c.x + i, c.y + j, 1, 1) || taken.has((c.x + i) + ',' + (c.y + j))) return false; return true; });
        if (!fits) continue;
        for (const c of cubes) { for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) taken.add((c.x + i) + ',' + (c.y + j)); cmds.push({ op: 'add', cube: c }); }
      }
    if (cmds.length) app.exec(`tile ${cmds.length} cubes`, { op: 'batch', cmds });
  }

  function hover(px, py, cell) {
    const h = view.hit(px, py);
    app.hover = h.c ? { c: h.c } : null;
    if (app.placing) app.overlay = placeGhosts(app.placing, cell);
    else if (app.tool === 'paint' && app.brush && (!h.c || isWire(h.c))) { const t = app.brushCube(), g = { ...t, x: cell.x, y: cell.y }; app.overlay = { ghosts: [{ ...g, ok: app.fits([g]) }] }; }
    else if (app.tool === 'insert') app.overlay = { line: lineAt(px, py) };
    else app.overlay = { hoverCell: view.s >= LOD.symbol ? cell : null };
    cv.style.cursor = space || app.tool === 'pan' ? 'grab'
      : app.tool === 'select' ? ({ knob: 'ns-resize', input: 'ns-resize', led: 'pointer', button: 'pointer', resize: 'nwse-resize', body: 'move' }[h.kind] || 'default')
      : app.tool === 'erase' ? 'not-allowed' : app.tool === 'insert' ? (lineAt(px, py).axis === 'x' ? 'col-resize' : 'row-resize') : 'crosshair';
    app.emit('hover');
  }
  cv.addEventListener('pointerleave', () => { if (!drag) { app.hover = null; if (!app.placing) app.overlay = null; app.emit('hover'); } });

  cv.addEventListener('dblclick', ev => {
    const { px, py } = local(ev), h = view.hit(px, py);
    if (h.kind === 'knob' && (ev.metaKey || ev.ctrlKey)) app.editKnob(h.c, h.i);
    else if (h.kind === 'knob') { if (h.c.knobs[h.i] !== h.k.def) app.exec(`${h.def.name}: ${h.k.name || 'knob'} = ${formatKnob(h.k, h.k.def)} (default)`, { op: 'setKnob', id: h.c.id, i: h.i, value: h.k.def }); }
    else if (h.kind === 'input') app.exec(`input ${h.port} reset`, { op: 'setInput', id: h.c.id, port: h.port, gain: 1, enabled: true });
  });

  cv.addEventListener('wheel', ev => {
    ev.preventDefault();
    const { px, py } = local(ev);
    if (ev.altKey) {
      const h = view.hit(px, py);
      if (h.kind === 'knob') {
        const k = h.k, v = h.c.knobs[h.i], dir = -Math.sign(ev.deltaY);
        let nv = k.scale === 'log' ? fromFraction(k, knobFraction(k, v) + dir * 0.01) : snap(k, (isFinite(v) ? v : 0) + dir * (k.step || (k.max - k.min) / 100) * (ev.shiftKey ? 0.1 : 1), ev.shiftKey);
        if (!k.soft) nv = clampKnob(k, nv);
        app.exec(`${h.def.name}: ${k.name || 'knob'} = ${formatKnob(k, nv)}`, { op: 'setKnob', id: h.c.id, i: h.i, value: nv });
      }
      return;
    }
    if (ev.ctrlKey || ev.metaKey) view.zoomAt(px, py, Math.exp(-ev.deltaY * 0.01));
    else { view.ox -= ev.deltaX; view.oy -= ev.deltaY; }
    app.save();
  }, { passive: false });

  window.addEventListener('keydown', ev => { if (ev.code === 'Space' && document.activeElement === cv) { space = true; ev.preventDefault(); } });
  window.addEventListener('keyup', ev => { if (ev.code === 'Space') space = false; });

  // ---- resize handle: resizable axes resize; fixed axes fill with copies (like a spreadsheet fill handle)
  function resizePlan(c, cell) {
    const def = defOf(c.type), r = def.resize || {}, tw = Math.max(1, cell.x - c.x + 1), th = Math.max(1, cell.y - c.y + 1);
    const w = r.w ? Math.min(r.w[1], Math.max(r.w[0], tw)) : c.w, h = r.h ? Math.min(r.h[1], Math.max(r.h[0], th)) : c.h;
    const nx = r.w ? 1 : Math.max(1, Math.floor(tw / c.w)), ny = r.h ? 1 : Math.max(1, Math.floor(th / c.h));
    const self = new Set([c.id]), cmds = [], ghosts = [];
    const main = app.placement([{ ...c, w, h }], self);
    ghosts.push({ ...c, w, h, ok: main.ok });
    if (!main.ok) return { cmds: [], ghosts };
    if (w !== c.w || h !== c.h) cmds.push(...removals(main.replace), { op: 'resize', id: c.id, w, h });
    const taken = new Set(main.replace);
    let copies = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (!i && !j) continue;
      const cube = { ...clone(c), id: newId(), w, h, x: c.x + i * w, y: c.y + j * h };
      const pl = app.placement([cube], self), ok = pl.ok && !pl.replace.some(id => taken.has(id));
      ghosts.push({ ...cube, ok });
      if (!ok) continue;
      pl.replace.forEach(id => taken.add(id));
      cmds.push(...removals(pl.replace), { op: 'add', cube: fixSize(cube) }); copies++;
    }
    const name = defOf(c.type).name;
    return { cmds, ghosts, label: copies ? `fill ${copies} × ${name}` : `resize ${name} to ${w}×${h}` };
  }
  const fixSize = cube => { const k = newCube(cube.type, cube); k.x = cube.x; k.y = cube.y; return k; };

  // ---- wire tool: a path of cells, right and down only, laid as wire pieces; crossing wires merge
  const DIRS = { right: [1, 0], down: [0, 1] };
  function wireTo(d, cell) {
    const path = d.path;
    let last = path[path.length - 1];
    while (last.x !== cell.x || last.y !== cell.y) {
      const prev = path[path.length - 2];
      if (prev && prev.x === cell.x && prev.y === cell.y) { path.pop(); break; }      // stepping back undoes
      const dx = Math.sign(cell.x - last.x), dy = Math.sign(cell.y - last.y);
      const next = dx ? { x: last.x + dx, y: last.y } : { x: last.x, y: last.y + dy };
      if (dx < 0 || (!dx && dy < 0)) { d.bad = true; return; }
      path.push(next); last = next;
    }
    d.bad = false;
  }
  const occupantAt = (x, y) => { const o = app.project.at(x, y); return o ? o.c : null; };
  function wirePieces(d) {
    const p = d.path, n = p.length, out = [];
    for (let k = 0; k < n; k++) {
      const c = p[k];
      let entry;
      if (k > 0) entry = p[k - 1].x < c.x ? 'W' : 'N';
      else { const left = occupantAt(c.x - 1, c.y), up = occupantAt(c.x, c.y - 1), nxt = p[1];
        entry = left && !up ? 'W' : up && !left ? 'N' : nxt ? (nxt.x > c.x ? 'W' : 'N') : left ? 'W' : 'N'; }
      let exit;
      if (k < n - 1) exit = p[k + 1].x > c.x ? 'E' : 'S';
      else { const right = occupantAt(c.x + 1, c.y), down = occupantAt(c.x, c.y + 1);
        exit = right && !down ? 'E' : down && !right ? 'S' : entry === 'W' ? 'E' : 'S'; }
      const key = (entry === 'W' ? 'w' : 'n') + (exit === 'E' ? 'e' : 's');
      const o = occupantAt(c.x, c.y);
      out.push({ x: c.x, y: c.y, key, existing: o, ok: !o || isWire(o) });
    }
    return out;
  }
  function wireOverlay(d) {
    const ps = wirePieces(d);
    app.overlay = { ghosts: ps.map(q => ({ ...newCube('routing/through', { params: { ...(q.existing && isWire(q.existing) ? q.existing.params : { we: false }), [q.key]: true } }), x: q.x, y: q.y, ok: q.ok && !d.bad })) };
  }
  function commitWire(d) {
    const ps = wirePieces(d);
    if (d.bad || ps.some(q => !q.ok)) { app.toast('wires run right and down, over empty cells or other wires'); return; }
    const cmds = [];
    for (const q of ps) {
      if (q.existing) { if (!q.existing.params[q.key]) cmds.push({ op: 'setParam', id: q.existing.id, key: q.key, value: true }); }
      else cmds.push({ op: 'add', cube: { ...newCube('routing/through', { params: { we: false, ws: false, ne: false, ns: false, [q.key]: true } }), x: q.x, y: q.y } });
    }
    if (cmds.length) app.exec(`wire ${ps.length} cells`, { op: 'batch', cmds });
  }

  // ---- insert tool: the grid line nearest to the pointer; insert/delete whole columns and rows
  function lineAt(px, py) {
    const w = view.toWorld(px, py), fx = w.x - Math.floor(w.x), fy = w.y - Math.floor(w.y);
    const dx = Math.min(fx, 1 - fx), dy = Math.min(fy, 1 - fy);
    return dx <= dy ? { axis: 'x', at: Math.round(w.x) } : { axis: 'y', at: Math.round(w.y) };
  }
  const AX = { x: { pos: 'x', size: 'w', in: 'W', out: 'E', wire: 'we' }, y: { pos: 'y', size: 'h', in: 'N', out: 'S', wire: 'ns' } };
  // Insert an empty column (axis 'x') or row ('y') before index `at`. Empty cells conduct, so only pass-through outputs
  // that crossed the line need a wire.
  function insertAtLine({ axis, at }) {
    const A = AX[axis], cmds = [];
    for (const c of app.project.cubes.values()) {
      const p = c[A.pos], n = c[A.size];
      if (p >= at) cmds.push({ op: 'move', id: c.id, x: c.x + (axis === 'x'), y: c.y + (axis === 'y') });
      else if (p + n > at) {
        const r = (defOf(c.type).resize || {})[A.size];
        if (!r || n + 1 > r[1]) { app.toast(`cannot insert: ${defOf(c.type).name} spans the line`); return false; }
        cmds.push({ op: 'resize', id: c.id, w: c.w + (axis === 'x'), h: c.h + (axis === 'y') });
      }
    }
    for (const e of app.edges) {
      if (e.out[0] !== A.out) continue;
      const from = app.project.cubes.get(e.from);
      if (from[A.pos] + from[A.size] !== at) continue;
      if (portsOf(from)[e.out[0]][+e.out.slice(1)]) continue;            // declared outputs conduct across the new empty cell
      const i = +e.out.slice(1), x = axis === 'x' ? at : from.x + i, y = axis === 'x' ? from.y + i : at;
      cmds.push({ op: 'add', cube: { ...newCube('routing/through', { params: { we: false, ws: false, ne: false, ns: false, [A.wire]: true } }), x, y } });
    }
    app.exec(`insert ${axis === 'x' ? 'column' : 'row'}`, { op: 'batch', cmds });
    return true;
  }
  // Delete the column (axis 'x') or row ('y') at index `at`: its cubes go, stretched cubes shrink, the rest closes up.
  function deleteLine({ axis, at }) {
    const A = AX[axis], cmds = [];
    for (const c of app.project.cubes.values()) {
      const p = c[A.pos], n = c[A.size];
      if (p > at) cmds.push({ op: 'move', id: c.id, x: c.x - (axis === 'x'), y: c.y - (axis === 'y') });
      else if (p + n > at) {
        if (n === 1) { cmds.push({ op: 'remove', id: c.id }); continue; }
        const r = (defOf(c.type).resize || {})[A.size];
        if (!r || n - 1 < r[0]) { app.toast(`cannot delete: ${defOf(c.type).name} spans it`); return false; }
        cmds.push({ op: 'resize', id: c.id, w: c.w - (axis === 'x'), h: c.h - (axis === 'y') });
      }
    }
    app.exec(`delete ${axis === 'x' ? 'column' : 'row'}`, { op: 'batch', cmds });
    return true;
  }
  app.insertLine = insertAtLine; app.deleteLine = deleteLine;
}
