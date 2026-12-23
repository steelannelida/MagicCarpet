// The grid view: world<->screen transforms, rendering with level of detail, hit testing.
import { defOf, portsOf, gridPorts, knobsOf, inputOf, logical, toLogical } from '../model/cube.js';
import { hsl, catHue, typeColor, text, fitText, drawSymbol, symbolOf, nameOf, drawArcKnob, drawNumberKnob, drawStaff, knobGeom } from './draw.js';

export const LOD = { tiny: 14, symbol: 24, full: 48 };

export class View {
  constructor(canvas, app) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.app = app;
    this.s = 72; this.ox = 40; this.oy = 40; this.dpr = 1; this.W = 0; this.H = 0;
  }

  resize() {
    this.dpr = window.devicePixelRatio || 1;
    this.W = this.cv.clientWidth; this.H = this.cv.clientHeight;
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
  }

  // ---- transforms
  sx(x) { return this.ox + x * this.s; }
  sy(y) { return this.oy + y * this.s; }
  toWorld(px, py) { return { x: (px - this.ox) / this.s, y: (py - this.oy) / this.s }; }
  cellAt(px, py) { const w = this.toWorld(px, py); return { x: Math.floor(w.x), y: Math.floor(w.y), fx: w.x - Math.floor(w.x), fy: w.y - Math.floor(w.y) }; }
  zoomAt(px, py, factor) {
    const s = Math.min(220, Math.max(6, this.s * factor)), w = this.toWorld(px, py);
    this.s = s; this.ox = px - w.x * s; this.oy = py - w.y * s;
  }
  fit(b) {
    if (!b) { this.s = 72; this.ox = 40; this.oy = 40; return; }
    const pad = 30, s = Math.min((this.W - 2 * pad) / b.w, (this.H - 2 * pad) / b.h, 110);
    this.s = Math.max(6, s);
    this.ox = (this.W - b.w * this.s) / 2 - b.x * this.s; this.oy = (this.H - b.h * this.s) / 2 - b.y * this.s;
  }

  // ---- hit testing: what is under a screen point
  hit(px, py) {
    const app = this.app, cell = this.cellAt(px, py), o = app.project.at(cell.x, cell.y);
    if (!o) return { kind: 'empty', cell };
    const c = o.c, def = defOf(c.type), { fx, fy } = cell, s = this.s, full = s >= LOD.full;
    const base = { c, def, cell, cx: o.cx, cy: o.cy };
    if (s >= LOD.symbol) {
      // input triangles of connected ports
      const pw = toLogical(c, 'W' + o.cy), pn = toLogical(c, 'N' + o.cx);      // ports are named logically
      if (o.cx === 0 && fx < 0.17 && Math.abs(fy - 0.5) < 0.17 && app.edgeInto.has(c.id + ':' + pw)) return { ...base, kind: 'input', port: pw };
      if (o.cy === 0 && fy < 0.17 && Math.abs(fx - 0.5) < 0.17 && app.edgeInto.has(c.id + ':' + pn)) return { ...base, kind: 'input', port: pn };
    }
    if (full) {
      if (o.cx === c.w - 1 && o.cy === 0 && fx > 0.8 && fy < 0.2) return { ...base, kind: 'led' };
      if (app.selection.has(c.id) && app.selection.size === 1 && o.cx === c.w - 1 && o.cy === c.h - 1 && fx > 0.82 && fy > 0.82) return { ...base, kind: 'resize' };
      const [lx, ly] = c.tr ? [o.cy, o.cx] : [o.cx, o.cy];                     // knobs and buttons sit in logical cells
      const b = def.buttons && def.buttons(logical(c)).find(b => b.cell[0] === lx && b.cell[1] === ly && fx >= b.rect[0] && fx < b.rect[2] && fy >= b.rect[1] && fy < b.rect[3]);
      if (b) return { ...base, kind: 'button', b };
      const ks = knobsOf(c);
      const i = ks.findIndex(k => (k.cell[0] === lx || k.ui === 'staff') && k.cell[1] === ly && k.ui !== 'none'   // a staff spans the row
        && (!k.part || (fx >= k.part[0] && fx < k.part[1])));                                                           // a part of the cell
      if (i >= 0) {
        const k = ks[i];
        const r = { x: 0, y: 0, s: 1 }, kg = knobGeom(r);
        const inKnob = k.ui === 'arc' ? Math.hypot(fx - kg.x, fy - kg.y) < kg.R * 1.45 : fy > 0.2 && fy < 0.86;
        if (inKnob) return { ...base, kind: 'knob', i, k };
      }
    }
    return { ...base, kind: 'body' };
  }

  // ---- rendering
  render() {
    const g = this.g, app = this.app;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#07090d'; g.fillRect(0, 0, this.W, this.H);
    this.drawGrid();
    const vis = this.visible();
    for (const c of app.project.cubes.values()) if (this.inView(c, vis)) this.drawCube(c);
    if (this.s >= LOD.tiny) for (let i = 0; i < app.edges.length; i++) this.drawEdge(app.edges[i], vis);
    this.drawOverlays();
  }

  visible() { const a = this.toWorld(0, 0), b = this.toWorld(this.W, this.H); return { x0: Math.floor(a.x) - 1, y0: Math.floor(a.y) - 1, x1: Math.ceil(b.x) + 1, y1: Math.ceil(b.y) + 1 }; }
  inView(c, v) { return c.x + c.w >= v.x0 && c.x <= v.x1 && c.y + c.h >= v.y0 && c.y <= v.y1; }

  drawGrid() {
    const g = this.g, s = this.s;
    if (s < 8) return;
    g.strokeStyle = `rgba(170,185,210,${s < 20 ? 0.06 : 0.12})`; g.lineWidth = 1; g.beginPath();
    for (let x = this.ox % s; x <= this.W; x += s) { const p = Math.round(x) + 0.5; g.moveTo(p, 0); g.lineTo(p, this.H); }
    for (let y = this.oy % s; y <= this.H; y += s) { const p = Math.round(y) + 0.5; g.moveTo(0, p); g.lineTo(this.W, p); }
    g.stroke();
  }

  // Live statistics of an output port, or null when the engine is off.
  live(id, port) {
    const app = this.app, i = app.portIndex.get(id + ':' + port);
    if (!app.stats || i === undefined) return null;
    const st = app.stats;
    return { pk: st.pk[i], mn: st.mn[i], mx: st.mx[i], last: st.last[i] };
  }

  sleeping(c) {
    if (!this.app.stats) return false;
    c = logical(c);
    for (let i = 0; i < c.h; i++) { const l = this.live(c.id, 'E' + i); if (!l || l.mn !== l.mx) return false; }
    for (let j = 0; j < c.w; j++) { const l = this.live(c.id, 'S' + j); if (!l || l.mn !== l.mx) return false; }
    return true;
  }

  // A logical cell of a cube on screen (transposed cubes swap the indices).
  cellRect(c, i, j) { if (c.tr) [i, j] = [j, i]; return { x: this.sx(c.x + i), y: this.sy(c.y + j), s: this.s }; }
  // Custom drawing assumes the logical layout: transposed cubes of more than one cell skip it (knobs still draw).
  drawsCustom(c, def) { return !!def.draw && !(c.tr && (c.w > 1 || c.h > 1)); }

  drawCube(c) {
    const g = this.g, def = defOf(c.type), s = this.s, hue = catHue(def);
    const x = this.sx(c.x), y = this.sy(c.y), w = c.w * s, h = c.h * s;
    const asleep = c.on && this.sleeping(c);
    const fillL = !c.on ? 8 : asleep ? 10 : 15, fillS = !c.on ? 10 : asleep ? 22 : 38;
    g.fillStyle = hsl(hue, fillS, fillL); g.fillRect(x, y, w, h);
    if (s < LOD.tiny) return;
    g.lineWidth = 1; g.strokeStyle = hsl(hue, c.on ? 60 : 15, c.on ? (asleep ? 30 : 44) : 26);
    if (!c.on) g.setLineDash([4, 3]);
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); g.setLineDash([]);
    if (s >= LOD.symbol) { this.drawFlow(c, c.on ? 1 : 0.4); this.drawOutputMarks(c, c.on ? 1 : 0.45); }
    if (c.tr && s >= LOD.symbol) {                                            // transposed: a diagonal in the bottom-left corner
      g.strokeStyle = hsl(hue, 50, 60, 0.8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 2, y + h - s * 0.16); g.lineTo(x + s * 0.16, y + h - 2); g.stroke();
    }
    const symColor = hsl(hue, c.on ? 70 : 15, c.on ? (asleep ? 45 : 70) : 40);
    const knobs = knobsOf(c);
    if (s < LOD.full) {
      if (s >= LOD.symbol) drawSymbol(g, symbolOf(def, c), x + Math.min(w, h) / 2, y + Math.min(w, h) / 2, Math.min(w, h) * 0.62, symColor);
      return;
    }
    // full detail
    const ui = this.uiFor(c, hue);
    const dim = c.on ? 1 : 0.5;
    knobs.forEach((k, i) => {
      if (k.ui === 'none') return;
      const r = this.cellRect(c, k.cell[0], k.cell[1]), v = c.knobs[i];
      if (k.ui === 'staff') return;              // drawn by the cube's draw hook (needs live state)
      if (k.ui === 'number') drawNumberKnob(g, r, k, v, hue, dim); else drawArcKnob(g, r, k, v, hue, dim);
      if (k.name && (k.cell[0] || k.cell[1] || c.w > 1 || c.h > 1)) fitText(g, k.name, r.x + s / 2, r.y + s * 0.27, s * 0.09, s * 0.9, hsl(hue, 25, 55, dim));
    });
    const custom = this.drawsCustom(c, def);
    if (!knobs.some(k => k.ui !== 'none' && k.cell[0] === 0 && k.cell[1] === 0) && !custom) {
      const m = Math.min(w, h);
      const sx = x + m / 2, sy = y + m * 0.54;
      if (c.tr && def.mirrorSymbol) { g.save(); g.translate(sx, sy); g.transform(0, 1, 1, 0, 0, 0); drawSymbol(g, symbolOf(def, c), 0, 0, m * 0.46, symColor); g.restore(); }
      else drawSymbol(g, symbolOf(def, c), sx, sy, m * 0.46, symColor);
    }
    if (custom) def.draw(g, logical(c), ui);
    // title strip: symbol + name, LED
    drawSymbol(g, symbolOf(def, c), x + s * 0.12, y + s * 0.11, s * 0.15, symColor);
    fitText(g, (c.tr ? '⤡ ' : '') + nameOf(def, c).toUpperCase(), x + s * 0.22, y + s * 0.11, s * 0.095, (w - s * 0.36), hsl(hue, 35, c.on ? 72 : 40), 'left');
    const lx = x + w - s * 0.1, ly = y + s * 0.1;
    g.beginPath(); g.arc(lx, ly, s * 0.04, 0, 7);
    g.fillStyle = c.on ? hsl(hue, 90, 60) : hsl(hue, 10, 25); g.fill();
    if (this.app.selection.has(c.id) && this.app.selection.size === 1) {
      g.fillStyle = hsl(0, 0, 85, 0.8);
      g.beginPath(); g.moveTo(x + w - 2, y + h - s * 0.14); g.lineTo(x + w - 2, y + h - 2); g.lineTo(x + w - s * 0.14, y + h - 2); g.fill();
    }
  }

  // Signal flow inside a cube, faint, behind its controls: each row that takes W and makes E is a line in the
  // signal's colour (a gradient when the cube converts one type into another); inputs on N that modulate it are
  // short arrows pointing in. Drawn in logical cells, so a transposed cube runs top to bottom.
  drawFlow(c, a) {
    const g = this.g, s = this.s, app = this.app, ports = portsOf(c), L = logical(c);
    const typeIn = name => { const e = app.edgeInto.get(c.id + ':' + name); const t = e ? app.types.get(e.from + ':' + e.out) : null; return t || null; };
    const color = (t, al) => typeColor(t, 55, al * a);
    const edge = (r, side) => (c.tr ? { W: [r.x + s / 2, r.y], E: [r.x + s / 2, r.y + s], N: [r.x, r.y + s / 2] } : { W: [r.x, r.y + s / 2], E: [r.x + s, r.y + s / 2], N: [r.x + s / 2, r.y] })[side];
    g.save(); g.lineCap = 'round';
    let rows = 0;
    for (let i = 0; i < L.h; i++) {
      const pin = ports.W[i], pout = ports.E[i];
      if (!pin || !pout) continue;
      rows++;
      const tin = typeIn('W' + i) || (pin.type !== 'any' ? pin.type : null), tout = app.types.get(c.id + ':E' + i) || tin;
      const [x0, y0] = edge(this.cellRect(c, 0, i), 'W'), [x1, y1] = edge(this.cellRect(c, L.w - 1, i), 'E');
      let stroke = color(tin, 0.32);
      if (tin !== tout) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0.2, color(tin, 0.32)); gr.addColorStop(0.8, color(tout, 0.32)); stroke = gr; }
      g.strokeStyle = stroke; g.lineWidth = Math.max(1.5, s * 0.045);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    if (rows) for (let j = 0; j < L.w; j++) {
      const p = ports.N[j];
      if (!p || !app.edgeInto.has(c.id + ':N' + j)) continue;
      const [x, y] = edge(this.cellRect(c, j, 0), 'N'), d = s * 0.2, [dx, dy] = c.tr ? [1, 0] : [0, 1];
      g.strokeStyle = color(typeIn('N' + j) || p.type, 0.5); g.lineWidth = Math.max(1, s * 0.025);
      g.beginPath(); g.moveTo(x + dx * s * 0.08, y + dy * s * 0.08); g.lineTo(x + dx * d, y + dy * d);
      g.lineTo(x + dx * d - dy * s * 0.04 - dx * s * 0.05, y + dy * d - dx * s * 0.04 - dy * s * 0.05);
      g.moveTo(x + dx * d, y + dy * d); g.lineTo(x + dx * d + dy * s * 0.04 - dx * s * 0.05, y + dy * d + dx * s * 0.04 - dy * s * 0.05);
      g.stroke();
    }
    g.restore();
  }

  // Declared outputs (not pass-throughs): a small type-coloured tab pointing out of the edge.
  drawOutputMarks(c, a) {
    const g = this.g, s = this.s, ports = gridPorts(c), hw = s * 0.07, d = s * 0.06;
    const mark = (port, side, i) => {
      g.fillStyle = typeColor(this.app.types.get(c.id + ':' + toLogical(c, port)), 58, a); g.beginPath();
      if (side === 'E') { const ex = this.sx(c.x + c.w), my = this.sy(c.y + i) + s / 2; g.moveTo(ex - d, my - hw); g.lineTo(ex, my); g.lineTo(ex - d, my + hw); }
      else { const ey = this.sy(c.y + c.h), mx = this.sx(c.x + i) + s / 2; g.moveTo(mx - hw, ey - d); g.lineTo(mx, ey); g.lineTo(mx + hw, ey - d); }
      g.closePath(); g.fill();
    };
    ports.E.forEach((p, i) => p && mark('E' + i, 'E', i));
    ports.S.forEach((p, j) => p && mark('S' + j, 'S', j));
  }

  // Helpers handed to a cube's draw() hook.
  uiFor(c, hue) {
    const self = this;
    return {
      g: this.g, s: this.s, hue, dim: c.on ? 1 : 0.5,
      cell: (i, j) => self.cellRect(c, i, j),
      rect: () => ({ x: self.sx(c.x), y: self.sy(c.y), w: c.w * self.s, h: c.h * self.s }),
      live: port => self.live(c.id, port),
      liveIn: port => { const e = self.app.edgeInto.get(c.id + ':' + port); return e ? self.live(e.from, e.out) : null; },
      powered: !!self.app.stats,
      text: (str, x, y, size, color, align) => text(self.g, str, x, y, size, color, align),
      fitText: (str, x, y, size, maxW, color, align) => fitText(self.g, str, x, y, size, maxW, color, align),
      staff: (r, notes, o) => drawStaff(self.g, r, notes, { id: c.id, hue, ...o }),
      arcKnob: (r, k, v) => drawArcKnob(self.g, r, k, v, hue, c.on ? 1 : 0.5),
      hsl,
    };
  }

  drawEdge(e, vis) {
    const app = this.app, g = this.g, s = this.s;
    const to = app.project.cubes.get(e.to);
    if (!to) return;
    const row = e.ginp[0] === 'W', idx = +e.ginp.slice(1);
    const cx = row ? to.x : to.x + idx, cy = row ? to.y + idx : to.y;
    const type = app.types.get(e.from + ':' + e.out);
    if (e.gap) this.drawSpan(e, row, cx, cy, type);
    if (cx < vis.x0 || cx > vis.x1 || cy < vis.y0 || cy > vis.y1) return;
    const bx = this.sx(cx), by = this.sy(cy);
    // signal type: a stripe on the shared boundary
    g.fillStyle = typeColor(type, 58);
    const t = Math.max(2, s * 0.03);
    if (row) g.fillRect(bx - t / 2, by + s * 0.25, t, s * 0.5); else g.fillRect(bx + s * 0.25, by - t / 2, s * 0.5, t);
    // signal level: the triangle inside the receiving cube
    const set = inputOf(to, e.inp), live = this.live(e.from, e.out);
    let fill;
    if (!live) fill = hsl(215, 10, 30);
    else if (live.mn === live.mx) fill = live.last === 0 ? hsl(215, 12, 22) : hsl(215, 10, 55);
    else if (type === 'audio' && live.pk > 1) fill = hsl(8, 95, 60);
    else fill = hsl(210, 30, 45 + 50 * Math.min(1, live.pk));
    const scale = set.enabled ? 0.45 + 0.55 * Math.min(1, Math.abs(set.gain)) : 1;
    const size = s * 0.16 * scale, hw = size * 0.62, depth = size * 0.85, tip = size * 0.14;
    g.beginPath();
    if (row) { const y = by + s / 2; g.moveTo(bx, y - hw); g.lineTo(bx + depth, y - tip); g.lineTo(bx + depth, y + tip); g.lineTo(bx, y + hw); }
    else { const x = bx + s / 2; g.moveTo(x - hw, by); g.lineTo(x - tip, by + depth); g.lineTo(x + tip, by + depth); g.lineTo(x + hw, by); }
    g.closePath();
    if (set.enabled) {
      g.save();
      if (live && live.mn !== live.mx) { g.shadowColor = fill; g.shadowBlur = 8; }
      g.fillStyle = fill; g.fill(); g.restore();
      if (set.gain < 0) { g.strokeStyle = hsl(8, 90, 60); g.lineWidth = 1; g.stroke(); }
    } else { g.strokeStyle = fill; g.lineWidth = 1.2; g.stroke(); }
  }

  // A connection across empty cells: a line along the conducting cells in the colour of its type, brighter while it changes.
  drawSpan(e, row, cx, cy, type) {
    const g = this.g, s = this.s, live = this.live(e.from, e.out);
    const active = live && live.mn !== live.mx, level = active ? Math.min(1, live.pk) : 0;
    const x1 = this.sx(cx), y1 = this.sy(cy), len = e.gap * s;
    g.save();
    g.strokeStyle = typeColor(type, active ? 50 + 25 * level : 40);
    g.globalAlpha = active ? 0.55 + 0.4 * level : 0.35;
    g.lineWidth = Math.max(1.5, s * (active ? 0.035 : 0.025));
    if (active) { g.shadowColor = g.strokeStyle; g.shadowBlur = 6; }
    if (!live || live.mn === live.mx && live.last === 0) g.setLineDash([s * 0.08, s * 0.08]);
    g.beginPath();
    if (row) { const y = y1 + s / 2; g.moveTo(x1 - len, y); g.lineTo(x1, y); }
    else { const x = x1 + s / 2; g.moveTo(x, y1 - len); g.lineTo(x, y1); }
    g.stroke(); g.restore();
  }

  drawOverlays() {
    const app = this.app, g = this.g, s = this.s;
    g.lineWidth = 2; g.strokeStyle = hsl(190, 90, 70);
    for (const id of app.selection) { const c = app.project.cubes.get(id); if (c) g.strokeRect(this.sx(c.x) + 1, this.sy(c.y) + 1, c.w * s - 2, c.h * s - 2); }
    if (app.cursor && app.tool === 'select') {                 // keyboard cursor: corner brackets
      const x = this.sx(app.cursor.x), y = this.sy(app.cursor.y), k = Math.max(4, s * 0.18);
      g.strokeStyle = hsl(150, 80, 60, 0.9); g.lineWidth = 2; g.beginPath();
      for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) {
        g.moveTo(cx + dx * k, cy + dy * 1.5); g.lineTo(cx + dx * 1.5, cy + dy * 1.5); g.lineTo(cx + dx * 1.5, cy + dy * k);
      }
      g.stroke();
    }
    const ov = app.overlay;
    if (!ov) return;
    if (ov.line) {                                              // insert tool: the grid line under the pointer
      g.strokeStyle = hsl(150, 80, 60, 0.9); g.lineWidth = 3; g.beginPath();
      if (ov.line.axis === 'x') { const x = this.sx(ov.line.at); g.moveTo(x, 0); g.lineTo(x, this.H); }
      else { const y = this.sy(ov.line.at); g.moveTo(0, y); g.lineTo(this.W, y); }
      g.stroke();
    }
    if (ov.rect) {
      const r = ov.rect;
      g.setLineDash([5, 4]); g.lineWidth = 1; g.strokeStyle = hsl(190, 80, 70);
      g.strokeRect(this.sx(r.x) + 0.5, this.sy(r.y) + 0.5, r.w * s, r.h * s); g.setLineDash([]);
    }
    if (ov.ghosts) for (const gh of ov.ghosts) {
      const def = defOf(gh.type), hue = catHue(def);
      g.fillStyle = gh.ok ? hsl(hue, 50, 40, 0.35) : hsl(0, 80, 45, 0.35);
      g.fillRect(this.sx(gh.x), this.sy(gh.y), gh.w * s, gh.h * s);
      g.strokeStyle = gh.ok ? hsl(hue, 70, 65, 0.8) : hsl(0, 90, 65, 0.9); g.lineWidth = 1;
      g.strokeRect(this.sx(gh.x) + 0.5, this.sy(gh.y) + 0.5, gh.w * s - 1, gh.h * s - 1);
      if (s >= LOD.symbol) drawSymbol(g, symbolOf(def, gh), this.sx(gh.x) + s / 2, this.sy(gh.y) + s / 2, s * 0.5, hsl(hue, 60, 75, 0.8));
    }
    if (ov.hoverCell && s >= LOD.symbol) {
      g.strokeStyle = 'rgba(200,220,255,0.25)'; g.lineWidth = 1;
      g.strokeRect(this.sx(ov.hoverCell.x) + 0.5, this.sy(ov.hoverCell.y) + 0.5, s - 1, s - 1);
    }
  }
}
