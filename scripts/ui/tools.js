// Pointer interaction on the grid: tools (select, paint, erase, tile, pan) and direct manipulation
// (knobs, input gain, on/off, move, resize, placing pasted cubes).
import { newCube, newId, clone, knobsOf, inputOf, defOf } from '../model/cube.js';
import { knobFraction, fromFraction, parseValue, formatKnob, noteName } from './draw.js';
import { LOD } from './view.js';

const DRAG_PX = 4;

export function initTools(app) {
  const cv = document.getElementById('grid'), view = app.view;
  let drag = null, space = false;
  const local = ev => { const b = cv.getBoundingClientRect(); return { px: ev.clientX - b.left, py: ev.clientY - b.top }; };

  // ---- helpers shared with keys/panels
  app.cubesAt = (cubes, dx, dy) => cubes.map(c => ({ ...c, x: c.x + dx, y: c.y + dy }));
  app.fits = (cubes, ignore) => cubes.every(c => app.project.free(c.x, c.y, c.w, c.h, ignore));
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
    return b.cube ? clone(b.cube) : newCube(b.type, { params: b.params });
  };

  // ---- placing (paste/duplicate/library drop)
  function placeGhosts(clip, cell) {
    const cubes = clip.cubes.map(c => ({ ...c, x: c.x + cell.x, y: c.y + cell.y }));
    const ok = app.fits(cubes);
    return { cubes, ok, ghosts: cubes.map(c => ({ ...c, ok })) };
  }
  function place(clip, cell, label) {
    const { cubes, ok } = placeGhosts(clip, cell);
    if (!ok) return false;
    const fresh = cubes.map(c => ({ ...clone(c), id: newId() }));
    app.exec(label, { op: 'batch', cmds: fresh.map(cube => ({ op: 'add', cube })) });
    app.selection = new Set(fresh.map(c => c.id));
    return true;
  }
  app.place = place;

  // ---- knob editing by typing
  const edit = document.getElementById('knob-edit');
  app.editKnob = (c, i) => {
    const k = knobsOf(c)[i], r = view.cellRect(c, k.cell[0], k.cell[1]);
    edit.hidden = false;
    Object.assign(edit.style, { left: r.x + 4 + 'px', top: r.y + r.s * 0.4 + 'px', width: r.s - 8 + 'px' });
    edit.value = k.ui === 'staff' ? noteName(c.knobs[i]) : formatKnob({ ...k, fmt: null, unit: '' }, c.knobs[i]);
    edit.focus(); edit.select();
    edit.onkeydown = ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        const v = parseValue(edit.value, k);
        if (v !== null) app.exec(`${defOf(c.type).name}: ${k.name || 'knob'} = ${formatKnob(k, v)}`, { op: 'setKnob', id: c.id, i, value: k.soft ? v : clampKnob(k, v) });
        edit.hidden = true; cv.focus();
      } else if (ev.key === 'Escape') { edit.hidden = true; cv.focus(); }
    };
    edit.onblur = () => { edit.hidden = true; };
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
    }
    if (drag) try { cv.setPointerCapture(ev.pointerId); } catch {}
  });

  function startSelect(h, ev, px, py) {
    const base = { px, py, moved: false };
    if (h.kind === 'input') {
      const set = inputOf(h.c, h.port);
      return { ...base, kind: 'gain', c: h.c, port: h.port, g0: set.gain, gain: set.gain, enabled: set.enabled };
    }
    if (h.kind === 'led') { app.exec(`${h.def.name}: ${h.c.on ? 'off' : 'on'}`, { op: 'setOn', id: h.c.id, value: !h.c.on }); return null; }
    if (h.c && !ev.shiftKey && !app.selection.has(h.c.id)) { app.selection = new Set([h.c.id]); app.emit('select'); }
    if (h.kind === 'knob') {
      const v = h.c.knobs[h.i], k = h.k;
      const start = isFinite(v) ? v : v > 0 ? k.max : k.min;
      return { ...base, kind: 'knob', c: h.c, i: h.i, k, v0: v, raw: k.scale === 'log' ? knobFraction(k, start) : start, value: v };
    }
    if (h.kind === 'resize') return { ...base, kind: 'resize', c: h.c };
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
    if (!app.project.free(cube.x, cube.y, cube.w, cube.h)) return;
    const cmd = { op: 'add', cube };
    drag.cmds.push(cmd); drag.invs.push(app.applyLive(cmd));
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
        const cubes = [...app.selection].map(id => app.project.cubes.get(id)).map(c => ({ ...c, x: c.x + dx, y: c.y + dy }));
        const ok = app.fits(cubes, app.selection);
        drag.dx = dx; drag.dy = dy; drag.ok = ok;
        app.overlay = { ghosts: cubes.map(c => ({ ...c, ok })) };
        break;
      }
      case 'resize': {
        const c = drag.c, r = defOf(c.type).resize;
        const w = Math.min(r.w ? r.w[1] : c.w, Math.max(r.w ? r.w[0] : c.w, cell.x - c.x + 1));
        const h = Math.min(r.h ? r.h[1] : c.h, Math.max(r.h ? r.h[0] : c.h, cell.y - c.y + 1));
        const ok = app.project.free(c.x, c.y, w, h, new Set([c.id]));
        drag.w = w; drag.h = h; drag.ok = ok;
        app.overlay = { ghosts: [{ ...c, w, h, ok }] };
        break;
      }
      case 'knob': {
        if (!drag.moved) break;
        const k = drag.k, dy = drag.py - py; drag.py = py; drag.px = px; drag.moved = true;
        const fine = ev.shiftKey ? 0.1 : 1;
        if (k.scale === 'log') drag.raw = Math.min(1, Math.max(0, drag.raw + dy / 200 * fine));
        else if (k.ui === 'staff') drag.raw = drag.raw + dy / 6 * fine;
        else drag.raw = drag.raw + dy / 200 * (k.max - k.min) * fine;
        if (k.scale !== 'log' && !k.soft) drag.raw = Math.min(k.max, Math.max(k.min, drag.raw));
        let v = k.scale === 'log' ? fromFraction(k, drag.raw) : drag.raw;
        v = snap(k, v, ev.shiftKey);
        if (k.scale === 'log') v = Math.min(k.max, Math.max(k.min, v));
        if (v !== drag.value) { drag.value = v; app.applyLive({ op: 'setKnob', id: drag.c.id, i: drag.i, value: v }); }
        break;
      }
      case 'gain': {
        if (!drag.moved) break;
        const dy = drag.py - py; drag.py = py; drag.px = px; drag.moved = true;
        drag.gain = Math.min(2, Math.max(-2, Math.round((drag.gain + dy / 150 * (ev.shiftKey ? 0.1 : 1)) * 1000) / 1000));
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
        app.overlay = null; app.emit('select');
        break;
      }
      case 'move':
        app.overlay = null;
        if (d.moved && d.ok && (d.dx || d.dy)) {
          const cmds = [...app.selection].map(id => { const c = app.project.cubes.get(id); return { op: 'move', id, x: c.x + d.dx, y: c.y + d.dy }; });
          app.exec(cmds.length > 1 ? `move ${cmds.length} cubes` : `move ${defOf(app.project.cubes.get(cmds[0].id).type).name}`, { op: 'batch', cmds });
        } else if (!d.moved) { const o = app.project.at(d.cell.x, d.cell.y); if (o) { app.selection = new Set([o.c.id]); app.emit('select'); } }
        break;
      case 'resize':
        app.overlay = null;
        if (d.ok && d.w && (d.w !== d.c.w || d.h !== d.c.h)) app.exec(`resize ${defOf(d.c.type).name} to ${d.w}×${d.h}`, { op: 'resize', id: d.c.id, w: d.w, h: d.h });
        break;
      case 'knob':
        if (d.moved && d.value !== d.v0) app.record(`${defOf(d.c.type).name}: ${d.k.name || 'knob'} = ${formatKnob(d.k, d.value)}`,
          { op: 'setKnob', id: d.c.id, i: d.i, value: d.value }, { op: 'setKnob', id: d.c.id, i: d.i, value: d.v0 });
        else if (!d.moved && d.k.ui === 'staff') app.exec(`${defOf(d.c.type).name}: ${d.c.on ? 'bypass' : 'on'}`, { op: 'setOn', id: d.c.id, value: !d.c.on });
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
    else if (app.tool === 'paint' && app.brush && !h.c) { const t = app.brushCube(); app.overlay = { ghosts: [{ ...t, x: cell.x, y: cell.y, ok: app.project.free(cell.x, cell.y, t.w, t.h) }] }; }
    else app.overlay = { hoverCell: view.s >= LOD.symbol ? cell : null };
    cv.style.cursor = space || app.tool === 'pan' ? 'grab'
      : app.tool === 'select' ? ({ knob: 'ns-resize', input: 'ns-resize', led: 'pointer', resize: 'nwse-resize', body: 'move' }[h.kind] || 'default')
      : app.tool === 'erase' ? 'not-allowed' : 'crosshair';
    app.emit('hover');
  }
  cv.addEventListener('pointerleave', () => { if (!drag) { app.hover = null; if (!app.placing) app.overlay = null; app.emit('hover'); } });

  cv.addEventListener('dblclick', ev => {
    const { px, py } = local(ev), h = view.hit(px, py);
    if (h.kind === 'knob') app.editKnob(h.c, h.i);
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
}
