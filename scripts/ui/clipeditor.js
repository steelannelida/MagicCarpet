// The clip editor in the bottom panel, for the selected clip. Time runs in columns of the clip (the sequencer steps
// above it). Note clips: piano roll, bend lane below, or a read-only score. Ramp and time clips: segments. Level clips:
// breakpoints. The bar holds recording (arm, overdub, takes) and the selected time segment's start and speed.
import { defOf, knobsOf, logical } from '../model/cube.js';
import { hsl, catHue, noteName, drawStaff } from './draw.js';
import { interp } from '../cubes/sequencing/cliplib.js';
import { mapCurve } from '../cubes/math/util.js';

const KEYW = 44, ROWH = 11, LANE = 64, BLACK = new Set([1, 3, 6, 8, 10]), HIT = 6;
const KIND = { 'sequencing/clip': 'note', 'sequencing/rampclip': 'ramp', 'sequencing/timeclip': 'time', 'sequencing/levelclip': 'level', 'time/rampmap': 'map', 'time/timemap': 'map', 'math/curve': 'map' };
const HINT = {
  note: 'click: add · drag: move · drag the end: length · double-click / ⌫: delete · arrows: nudge · Shift: fine · wheel: pitch · bend lane: click adds a point, drag moves, double-click deletes',
  ramp: 'click: add a segment · drag: move · drag the end: length · drag a point: value · click the line: bend point · double-click: delete · Shift: fine',
  time: 'click: add a segment · drag: move · drag the end: length · start and speed above · double-click / ⌫: delete · Shift: fine',
  level: 'click: add a point · drag: move · double-click / ⌫: delete · wheel: value range · Shift: fine',
  map: 'input → output · click: add a point · drag: move · double-click / ⌫: delete · wheel: value range · Shift: fine',
  curve: 'input → output · click: add a point · drag: move · Alt+drag a segment: bend it · double-click / ⌫: delete · wheel: output range · Shift: fine',
};

export function initClipEditor(app) {
  const bottom = document.getElementById('bottom'), info = document.getElementById('info');
  const root = document.createElement('div');
  root.id = 'clip-editor'; root.hidden = true;
  root.innerHTML = `<div class="bar"><b class="name">Clip</b> <span class="size"></span>
    <button class="rec" title="Arm: the clip passes W through and records it while it plays (same as ● on the cube)">● Rec</button>
    <label class="od"><input type="checkbox"> overdub</label>
    <select class="takes" title="Recorded takes: pick one to make it the content again"></select>
    <button class="score" title="Show the notes as a score (read-only)">Score</button>
    <span class="seg">start <input class="start" type="number" step="0.01"> s · speed <input class="speed" type="number" step="0.05"></span>
    <span class="hint"></span></div>
    <canvas tabindex="0" data-own-keys></canvas>`;
  bottom.insertBefore(root, info.nextSibling);
  const $ = q => root.querySelector(q), cv = $('canvas'), g = cv.getContext('2d');
  const st = { id: null, top: new Map(), range: new Map(), sel: null, lastLen: 1, score: false };
  app.clipEditor = st;

  const clip = () => { const c = st.id && app.project.cubes.get(st.id); return c && KIND[c.type] ? logical(c) : null; };   // columns are logical
  const kind = c => KIND[c.type];
  const P = (c, key) => c.params[key] || [];
  // live edits during a drag, then one recorded step for the gesture
  const live = (c, key, value) => app.applyLive({ op: 'setParam', id: c.id, key, value });
  const done = (c, key, value, old, label) => app.record(label, { op: 'setParam', id: c.id, key, value }, { op: 'setParam', id: c.id, key, value: old });
  const commit = (c, key, value, label) => app.exec(label, { op: 'setParam', id: c.id, key, value });

  // ---- show/hide with the selection
  function sync() {
    const one = app.selection.size === 1 ? app.project.cubes.get([...app.selection][0]) : null;
    const show = !!one && !!KIND[one.type];
    if (show && one.id !== st.id) { st.id = one.id; st.sel = null; }
    if (!show) st.id = null;
    if (show === !root.hidden) return;
    root.hidden = !show; bottom.classList.toggle('clip', show);
    document.documentElement.style.setProperty('--bottom', show ? '300px' : '');
    app.view.resize();
  }

  // ---- geometry: x by column; y by kind
  let W = 0, H = 0;
  const isMap = c => kind(c) === 'map', rampMap = c => c.type === 'time/rampmap';
  const ptsKey = c => (isMap(c) ? 'pts' : 'points');
  // x span: columns for clips; ramp units (0..1) or seconds for curves
  const mathCurve = c => c.type === 'math/curve';
  // x range: columns for clips; 0..1 for a ramp curve; 0.. seconds for a time curve; around the points for a math curve
  const xRange = c => {
    if (!isMap(c)) return [0, c.w];
    if (rampMap(c)) return [0, 1];
    const xs = P(c, 'pts').map(p => p[0]);
    if (!mathCurve(c)) return [0, Math.max(1, ...xs.map(x => x * 1.25))];
    if (!st.xr) st.xr = new Map();
    if (!st.xr.has(c.id)) { const lo = Math.min(0, ...xs), hi = Math.max(1, ...xs), pad = (hi - lo) * 0.1; st.xr.set(c.id, [lo - pad, hi + pad]); }
    return st.xr.get(c.id);
  };
  const spanOf = c => { const [a, b] = xRange(c); return b - a; };
  const colW = c => (W - KEYW) / spanOf(c);
  const xOf = (c, t) => KEYW + (t - xRange(c)[0]) * colW(c), tOf = (c, x) => (x - KEYW) / colW(c) + xRange(c)[0];
  const curveAt = (c, pts, t) => (mathCurve(c) ? mapCurve(pts, t) : interp(pts, t));
  const snapQ = fine => (fine ? 1 / 16 : 1 / 4);
  const snap = (t, fine) => Math.round(t / snapQ(fine)) * snapQ(fine);
  const rollH = c => (kind(c) === 'note' && !st.score ? H - LANE : H);
  // note roll
  const topOf = c => {
    if (!st.top.has(c.id)) { const ps = P(c, 'notes').map(n => n.p), mid = ps.length ? (Math.min(...ps) + Math.max(...ps)) / 2 : 60; st.top.set(c.id, Math.round(mid + rollH(c) / ROWH / 2)); }
    return st.top.get(c.id);
  };
  const yOfP = (c, p) => (topOf(c) - p) * ROWH, pOf = (c, y) => Math.round(topOf(c) - y / ROWH + 0.5);
  // bend lane: ±12 semitones
  const laneY = v => H - LANE / 2 - v / 24 * (LANE - 8), laneV = y => Math.max(-24, Math.min(24, (H - LANE / 2 - y) / (LANE - 8) * 24));
  // values (ramp, level)
  const rangeOf = c => {
    if (kind(c) === 'ramp' || rampMap(c)) return [-0.25, 1.25];
    if (!st.range.has(c.id)) { const vs = P(c, ptsKey(c)).map(p => p[1]), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs), pad = (hi - lo) * 0.1; st.range.set(c.id, [lo - pad, hi + pad]); }
    return st.range.get(c.id);
  };
  const yOfV = (c, v) => { const [lo, hi] = rangeOf(c); return 6 + (1 - (v - lo) / (hi - lo)) * (H - 12); };
  const vOf = (c, y) => { const [lo, hi] = rangeOf(c); return lo + (1 - (y - 6) / (H - 12)) * (hi - lo); };

  function playhead(c) {
    if (isMap(c)) { const e = app.edgeInto.get(c.id + ':W0'), l = e && app.view.live(e.from, e.out); return l && l.last > 0 ? l.last : null; }
    for (let j = 0; j < c.w; j++) { const l = app.view.live(c.id, 'S' + j); if (l && l.last > 0) return j + l.last; }
    return null;
  }

  // ---- drawing
  function render() {
    const c = clip();
    if (!c || root.hidden) return;
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    W = r.width; H = r.height;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = kind(c), hue = catHue(defOf(c.type));
    g.fillStyle = '#0a0e14'; g.fillRect(0, 0, W, H);
    if (k === 'note') { if (st.score) drawScore(c, hue); else { drawRoll(c, hue); drawLane(c, hue); } }
    else {
      drawGrid(c, 0, H);
      if (k === 'level' || k === 'map') drawLevel(c, hue); else drawSegs(c, hue);
    }
    const pos = playhead(c);
    if (pos !== null) { const x = xOf(c, pos); g.fillStyle = hsl(hue, 70, 85, 0.8); g.fillRect(x, 0, 1.5, H); }
    renderBar(c, k);
  }
  function drawGrid(c, y0, h) {
    const [a, b] = xRange(c), per = b - a > 8 ? 1 : 4;
    for (let q = Math.ceil(a * per); q <= b * per; q++) { const x = Math.round(xOf(c, q / per)) + 0.5; g.fillStyle = q % per ? '#18212e' : '#2c3a50'; g.fillRect(x - 0.5, y0, 1, h); }
  }
  function drawRoll(c, hue) {
    const top = topOf(c), h = rollH(c), rows = Math.ceil(h / ROWH) + 1;
    g.save(); g.beginPath(); g.rect(0, 0, W, h); g.clip();
    for (let i = 0; i < rows; i++) {
      const p = top - i, y = i * ROWH, black = BLACK.has(((p % 12) + 12) % 12);
      g.fillStyle = black ? '#0c1119' : '#101722'; g.fillRect(KEYW, y, W - KEYW, ROWH);
      g.fillStyle = black ? '#1a2230' : '#c9d3e0'; g.fillRect(0, y, KEYW - 2, ROWH - 1);
      if (p % 12 === 0) { g.fillStyle = '#0a0e14'; g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle'; g.fillText(noteName(p), 3, y + ROWH / 2); g.fillStyle = '#1d2838'; g.fillRect(KEYW, y + ROWH - 1, W - KEYW, 1); }
    }
    drawGrid(c, 0, h);
    for (const n of P(c, 'notes')) {
      const x = xOf(c, n.t), y = yOfP(c, n.p), w = Math.max(3, n.d * colW(c) - 1);
      g.fillStyle = hsl(hue, 85, n === st.sel ? 78 : 58); g.fillRect(x, y + 1, w, ROWH - 2);
      g.fillStyle = hsl(hue, 60, 30); g.fillRect(x + w - 3, y + 2, 2, ROWH - 4);
    }
    g.restore();
  }
  function drawLane(c, hue) {
    const y0 = H - LANE;
    g.fillStyle = '#0d131c'; g.fillRect(0, y0, W, LANE);
    g.fillStyle = '#1d2838'; g.fillRect(0, y0, W, 1); g.fillRect(KEYW, laneY(0), W - KEYW, 1);
    g.fillStyle = '#6c7a90'; g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle';
    g.fillText('+12', 3, laneY(12) + 3); g.fillText('bend', 3, laneY(0)); g.fillText('−12', 3, laneY(-12) - 3);
    drawGrid(c, y0 + 1, LANE - 1);
    const b = P(c, 'bend');
    if (!b.length) return;
    g.strokeStyle = hsl(hue, 70, 70); g.lineWidth = 1.5; g.beginPath();
    for (let x = KEYW; x <= W; x += 2) { const y = laneY(interp(b, tOf(c, x))); if (x === KEYW) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (const p of b) { g.fillStyle = hsl(hue, 85, p === st.sel ? 85 : 65); g.beginPath(); g.arc(xOf(c, p[0]), laneY(p[1]), 3.5, 0, 7); g.fill(); }
  }
  function drawScore(c, hue) {
    const s = Math.min(colW(c), H * 0.9), notes = P(c, 'notes');
    drawStaff(g, { x: KEYW, y: (H - s) / 2, s }, notes, { id: 'editor:' + c.id, hue, on: true, cells: c.w, label: false });
    if (s * c.w < W - KEYW - 4) { g.fillStyle = '#6c7a90'; g.font = '11px ui-monospace, Menlo, monospace'; g.fillText('(scaled to fit)', KEYW + 4, H - 8); }
  }
  function drawLevel(c, hue) {
    const pts = P(c, ptsKey(c)), [lo, hi] = rangeOf(c);
    if (isMap(c)) { g.fillStyle = '#6c7a90'; g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'bottom'; for (const x of xRange(c)) g.fillText(String(+x.toFixed(2)) + (c.type === 'time/timemap' ? ' s' : ''), Math.min(W - 30, xOf(c, x) + 2), H - 2); }
    g.fillStyle = '#6c7a90'; g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle';
    for (const v of [lo, 0, hi]) { const y = yOfV(c, v); g.fillText(String(+v.toFixed(2)), 3, Math.max(8, Math.min(H - 8, y))); g.fillStyle = '#1d2838'; g.fillRect(KEYW, y, W - KEYW, 1); g.fillStyle = '#6c7a90'; }
    if (!pts.length) return;
    g.strokeStyle = hsl(hue, 80, 62); g.lineWidth = 1.6; g.beginPath();
    for (let x = KEYW; x <= W; x += 2) { const y = yOfV(c, curveAt(c, pts, tOf(c, x))); if (x === KEYW) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (const p of pts) { g.fillStyle = hsl(hue, 85, p === st.sel ? 85 : 65); g.beginPath(); g.arc(xOf(c, p[0]), yOfV(c, p[1]), 4, 0, 7); g.fill(); }
  }
  function drawSegs(c, hue) {
    const k = kind(c);
    if (k === 'ramp') for (const v of [0, 1]) { g.fillStyle = '#1d2838'; g.fillRect(KEYW, yOfV(c, v), W - KEYW, 1); g.fillStyle = '#6c7a90'; g.font = '9px ui-monospace, Menlo, monospace'; g.fillText(String(v), 3, yOfV(c, v)); }
    for (const sg of P(c, 'segs')) {
      const x = xOf(c, sg.t), w = Math.max(3, sg.d * colW(c)), sel = sg === st.sel;
      g.fillStyle = hsl(hue, 50, sel ? 22 : 16); g.fillRect(x, 4, w - 1, H - 8);
      g.fillStyle = hsl(hue, 60, 35); g.fillRect(x + w - 3, 6, 2, H - 12);
      g.strokeStyle = hsl(hue, 85, sel ? 78 : 62); g.lineWidth = 1.6; g.beginPath();
      if (k === 'ramp') {
        sg.pts.forEach(([px, py], i) => { const X = x + px * w, Y = yOfV(c, py); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
        g.stroke();
        for (const p of sg.pts) { g.fillStyle = hsl(hue, 85, p === st.selPt ? 88 : 66); g.beginPath(); g.arc(x + p[0] * w, yOfV(c, p[1]), 3.5, 0, 7); g.fill(); }
      } else {
        const rise = Math.max(-1, Math.min(1, sg.speed / 2)), mid = H / 2;
        g.moveTo(x + 2, mid + rise * (H / 2 - 14)); g.lineTo(x + w - 4, mid - rise * (H / 2 - 14)); g.stroke();
        g.fillStyle = hsl(hue, 40, 75); g.font = '11px ui-monospace, Menlo, monospace'; g.textBaseline = 'top';
        g.fillText(`${sg.start.toFixed(2)} s ×${+sg.speed.toFixed(2)}`, x + 5, 8);
      }
    }
  }
  function renderBar(c, k) {
    const def = defOf(c.type), arm = knobsOf(c).findIndex(q => q.name === 'arm');
    $('.rec').hidden = arm < 0;
    $('.name').textContent = def.name;
    const count = k === 'note' ? `${P(c, 'notes').length} notes` : k === 'level' || k === 'map' ? `${P(c, ptsKey(c)).length} points` : `${P(c, 'segs').length} segments`;
    $('.size').textContent = k === 'map' ? count : `${c.w} column${c.w > 1 ? 's' : ''} · ${count}`;
    $('.rec').classList.toggle('on', c.knobs[arm] >= 0.5);
    $('.od').hidden = !('overdub' in c.params); $('.od input').checked = !!c.params.overdub;
    const takes = P(c, 'takes'), sel = $('.takes');
    sel.hidden = !takes.length;
    if (sel.dataset.key !== c.id + ':' + takes.length) {
      sel.dataset.key = c.id + ':' + takes.length;
      sel.innerHTML = `<option value="">takes (${takes.length})</option>` + takes.map((_, i) => `<option value="${i}">take ${i + 1}${i === takes.length - 1 ? ' (latest)' : ''}</option>`).join('');
    }
    $('.score').hidden = k !== 'note'; $('.score').classList.toggle('on', st.score);
    const seg = k === 'time' && st.sel && P(c, 'segs').includes(st.sel) ? st.sel : null;
    $('.seg').hidden = !seg;
    if (seg && document.activeElement !== $('.start')) $('.start').value = seg.start;
    if (seg && document.activeElement !== $('.speed')) $('.speed').value = seg.speed;
    $('.hint').textContent = k === 'note' && st.score ? 'read-only score; switch Score off to edit' : mathCurve(c) ? HINT.curve : HINT[k];
  }

  // ---- bar controls
  $('.rec').onclick = () => {
    const c = clip(); if (!c) return;
    const i = knobsOf(c).findIndex(q => q.name === 'arm');
    app.applyLive({ op: 'setKnob', id: c.id, i, value: c.knobs[i] >= 0.5 ? 0 : 1 });
    if (!app.stats) app.toast('start the engine; the clip records W while it plays');
    render();
  };
  $('.od input').onchange = e => { const c = clip(); if (c) app.exec(`${defOf(c.type).name}: overdub ${e.target.checked ? 'on' : 'off'}`, { op: 'setParam', id: c.id, key: 'overdub', value: e.target.checked }); };
  $('.takes').onchange = e => { const c = clip(); if (c && e.target.value !== '') app.useTake(c, +e.target.value); e.target.value = ''; };
  $('.score').onclick = () => { st.score = !st.score; st.sel = null; render(); };
  const segField = key => e => {
    const c = clip(), segs = c && P(c, 'segs'), i = segs ? segs.indexOf(st.sel) : -1, v = +e.target.value;
    if (i < 0 || !isFinite(v)) return;
    const next = segs.slice(); next[i] = { ...segs[i], [key]: v }; st.sel = next[i];
    commit(c, 'segs', next, `${defOf(c.type).name}: ${key} ${v}`);
  };
  $('.start').onchange = segField('start'); $('.speed').onchange = segField('speed');

  // ---- hit testing
  const local = ev => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  const hitNote = (c, x, y) => {
    const t = tOf(c, x), p = pOf(c, y);
    let best = null;
    for (const n of P(c, 'notes')) if (n.p === p && t >= n.t && t <= n.t + n.d) best = n;
    return best && { n: best, edge: xOf(c, best.t + best.d) - x < 7 };
  };
  const hitPoint = (c, pts, x, y, yOf) => pts.find(p => Math.hypot(xOf(c, p[0]) - x, yOf(p[1]) - y) < HIT);
  const hitSeg = (c, x) => { const t = tOf(c, x); let best = null; for (const s of P(c, 'segs')) if (t >= s.t && t <= s.t + s.d) best = s; return best && { s: best, edge: xOf(c, best.t + best.d) - x < 7 }; };

  // ---- pointer editing: each gesture edits one param live and is recorded once on release
  let drag = null;
  cv.addEventListener('pointerdown', ev => {
    const c = clip(); if (!c || ev.button !== 0) return;
    cv.focus();
    const { x, y } = local(ev), k = kind(c), fine = ev.shiftKey;
    if (x < KEYW || (k === 'note' && st.score)) return;
    drag = null;
    if (k === 'note' && y >= H - LANE) {                           // bend lane
      const old = P(c, 'bend'), p = hitPoint(c, old, x, y, laneY);
      if (p) { st.sel = p; drag = { key: 'bend', old, i: old.indexOf(p), mode: 'pt', x, y }; }
      else {
        const pt = [Math.max(0, Math.min(c.w, snap(tOf(c, x), true))), Math.round(laneV(y) * 2) / 2], next = [...old, pt].sort((a, b) => a[0] - b[0]);
        live(c, 'bend', next); st.sel = pt;
        drag = { key: 'bend', old, i: next.indexOf(pt), mode: 'pt', x, y, created: true, moved: true };
      }
    } else if (k === 'note') {
      const old = P(c, 'notes'), h = hitNote(c, x, y);
      if (h) { st.sel = h.n; drag = { key: 'notes', old, i: old.indexOf(h.n), mode: h.edge ? 'len' : 'move', x, y, base: { ...h.n } }; }
      else {
        const t = Math.min(c.w - 1 / 16, Math.floor(tOf(c, x) / snapQ(fine)) * snapQ(fine)), n = { t, d: Math.min(st.lastLen, c.w - t), p: pOf(c, y) }, next = [...old, n];
        live(c, 'notes', next); st.sel = n;
        drag = { key: 'notes', old, i: next.length - 1, mode: 'len', x, y, base: { ...n }, created: true, moved: true };
      }
    } else if (k === 'map' && mathCurve(c) && ev.altKey) {          // Alt+drag on a segment: bend it (its left point's bend)
      const old = P(c, 'pts'), sorted = old.slice().sort((a, b) => a[0] - b[0]), t = tOf(c, x);
      const j = sorted.findIndex((q, i) => i < sorted.length - 1 && q[0] <= t && t < sorted[i + 1][0]);
      if (j < 0) return;
      live(c, 'pts', sorted); st.sel = sorted[j];
      drag = { key: 'pts', old, i: j, mode: 'bend', x, y, b0: sorted[j][2] || 0 };
    } else if (k === 'level' || k === 'map') {
      const key = ptsKey(c), old = P(c, key), p = hitPoint(c, old, x, y, v => yOfV(c, v));
      if (p) { st.sel = p; drag = { key, old, i: old.indexOf(p), mode: 'pt', x, y }; }
      else {
        const [xa, xb] = xRange(c), pt = [Math.max(mathCurve(c) ? -Infinity : xa, Math.min(isMap(c) && !rampMap(c) ? Infinity : xb, fine ? tOf(c, x) : snap(tOf(c, x), true))), +vOf(c, y).toFixed(3)], next = [...old, pt].sort((a, b) => a[0] - b[0]);
        live(c, key, next); st.sel = pt;
        drag = { key, old, i: next.indexOf(pt), mode: 'pt', x, y, created: true, moved: true };
      }
    } else {                                                         // ramp / time segments
      const old = P(c, 'segs'), h = hitSeg(c, x);
      const pt = k === 'ramp' && h && h.s.pts.find(p => Math.hypot(xOf(c, h.s.t + p[0] * h.s.d) - x, yOfV(c, p[1]) - y) < HIT);
      if (pt) { st.sel = h.s; st.selPt = pt; drag = { key: 'segs', old, i: old.indexOf(h.s), mode: 'curve', j: h.s.pts.indexOf(pt), x, y, base: h.s }; }
      else if (h && k === 'ramp' && !h.edge && Math.abs(yOfV(c, interp(h.s.pts, (tOf(c, x) - h.s.t) / h.s.d)) - y) < HIT) {     // on the line: a bend point
        const u = (tOf(c, x) - h.s.t) / h.s.d, p = [+u.toFixed(4), +interp(h.s.pts, u).toFixed(4)], s = { ...h.s, pts: [...h.s.pts, p].sort((a, b) => a[0] - b[0]) };
        const next = old.slice(); next[old.indexOf(h.s)] = s; live(c, 'segs', next); st.sel = s; st.selPt = p;
        drag = { key: 'segs', old, i: next.indexOf(s), mode: 'curve', j: s.pts.indexOf(p), x, y, base: s, moved: true, created: true };
      } else if (h) { st.sel = h.s; st.selPt = null; drag = { key: 'segs', old, i: old.indexOf(h.s), mode: h.edge ? 'len' : 'move', x, y, base: { ...h.s } }; }
      else {
        const t = Math.min(c.w - 1 / 16, Math.floor(tOf(c, x) / snapQ(fine)) * snapQ(fine));
        const s = k === 'ramp' ? { t, d: Math.min(st.lastLen, c.w - t), pts: [[0, 0], [1, 1]] } : { t, d: Math.min(st.lastLen, c.w - t), start: 0, speed: 1 }, next = [...old, s];
        live(c, 'segs', next); st.sel = s;
        drag = { key: 'segs', old, i: next.length - 1, mode: 'len', x, y, base: { ...s }, created: true, moved: true };
      }
    }
    try { cv.setPointerCapture(ev.pointerId); } catch {}
    render();
  });
  cv.addEventListener('pointermove', ev => {
    const c = clip(); if (!c || !drag) return;
    const { x, y } = local(ev), fine = ev.shiftKey;
    if (Math.hypot(x - drag.x, y - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    const dt = (x - drag.x) / colW(c), list = P(c, drag.key).slice();
    if (drag.mode === 'bend') {
      const q = list[drag.i], b = +Math.max(-1, Math.min(1, drag.b0 + (drag.y - y) / 80)).toFixed(2);
      list[drag.i] = b ? [q[0], q[1], b] : [q[0], q[1]]; st.sel = list[drag.i];
    } else if (drag.mode === 'pt') {                                        // a breakpoint (bend or level)
      const isBend = drag.key === 'bend', t = Math.max(mathCurve(c) ? -Infinity : 0, Math.min(isMap(c) && !rampMap(c) ? Infinity : spanOf(c), fine ? tOf(c, x) : snap(tOf(c, x), true)));
      const v = isBend ? (fine ? +laneV(y).toFixed(2) : Math.round(laneV(y) * 2) / 2) : +vOf(c, y).toFixed(fine ? 4 : 3);
      const prev = list[drag.i], p = prev && prev.length > 2 ? [t, v, prev[2]] : [t, v]; list[drag.i] = p;   // keep a curve point's bend list.sort((a, b) => a[0] - b[0]); drag.i = list.indexOf(p); st.sel = p;
    } else if (drag.mode === 'curve') {                             // a ramp segment's curve point: ends move vertically only
      const s = drag.base, pts = s.pts.map(p => p.slice()), j = drag.j, last = pts.length - 1;
      const u = j === 0 ? 0 : j === last ? 1 : Math.max(pts[j - 1][0] + 0.01, Math.min(pts[j + 1][0] - 0.01, (tOf(c, x) - s.t) / s.d));
      pts[j] = [+u.toFixed(4), +vOf(c, y).toFixed(fine ? 4 : 2)];
      list[drag.i] = { ...s, pts }; st.sel = list[drag.i]; st.selPt = pts[j];
    } else {
      const b = drag.base, n = { ...b };
      if (drag.mode === 'move') {
        n.t = Math.max(0, Math.min(c.w - Math.min(b.d, 1 / 16), snap(b.t + dt, fine)));
        n.d = Math.min(b.d, c.w - n.t);
        if (drag.key === 'notes') n.p = Math.max(0, Math.min(127, b.p + Math.round((drag.y - y) / ROWH)));
      } else n.d = Math.max(snapQ(fine), Math.min(c.w - b.t, snap(b.t + b.d + dt, fine) - b.t));
      list[drag.i] = n; st.sel = n;
    }
    live(c, drag.key, list);
    render();
  });
  cv.addEventListener('pointerup', () => {
    const c = clip(), d = drag; drag = null;
    if (!c || !d || !d.moved) return;
    const item = P(c, d.key)[d.i], name = defOf(c.type).name;
    if ((d.mode === 'len' || d.created) && item && item.d) st.lastLen = item.d;
    const what = d.mode === 'bend' ? 'segment bend' : d.key === 'notes' ? noteName(item.p) : d.key === 'bend' ? 'bend point' : d.key === 'points' ? 'point' : d.mode === 'curve' ? 'curve point' : 'segment';
    done(c, d.key, P(c, d.key), d.old, `${name}: ${d.created ? 'add' : d.mode === 'len' ? 'length of' : d.mode === 'bend' ? 'set' : 'move'} ${what}`);
  });
  cv.addEventListener('dblclick', ev => {
    const c = clip(); if (!c) return;
    const { x, y } = local(ev), k = kind(c), name = defOf(c.type).name;
    if (k === 'note' && y >= H - LANE) { const b = P(c, 'bend'), p = hitPoint(c, b, x, y, laneY); if (p) commit(c, 'bend', b.filter(q => q !== p), `${name}: delete bend point`); }
    else if (k === 'note') { const h = hitNote(c, x, y); if (h) commit(c, 'notes', P(c, 'notes').filter(n => n !== h.n), `${name}: delete ${noteName(h.n.p)}`); }
    else if (k === 'level' || k === 'map') { const key = ptsKey(c), ps = P(c, key), p = hitPoint(c, ps, x, y, v => yOfV(c, v)); if (p) commit(c, key, ps.filter(q => q !== p), `${name}: delete point`); }
    else {
      const segs = P(c, 'segs'), h = hitSeg(c, x); if (!h) return;
      const pt = k === 'ramp' && h.s.pts.find((p, j) => j > 0 && j < h.s.pts.length - 1 && Math.hypot(xOf(c, h.s.t + p[0] * h.s.d) - x, yOfV(c, p[1]) - y) < HIT);
      if (pt) commit(c, 'segs', segs.map(s => (s === h.s ? { ...s, pts: s.pts.filter(p => p !== pt) } : s)), `${name}: delete curve point`);
      else commit(c, 'segs', segs.filter(s => s !== h.s), `${name}: delete segment`);
    }
    st.sel = null;
  });
  cv.addEventListener('wheel', ev => {
    const c = clip(); if (!c) return;
    ev.preventDefault();
    if (kind(c) === 'note') st.top.set(c.id, Math.max(10, Math.min(127, topOf(c) - Math.sign(ev.deltaY) * (ev.shiftKey ? 12 : 2))));
    else if (kind(c) === 'level' || isMap(c)) { const [lo, hi] = rangeOf(c), m = (lo + hi) / 2, f = ev.deltaY > 0 ? 1.2 : 1 / 1.2; st.range.set(c.id, [m - (m - lo) * f, m + (hi - m) * f]); }
    render();
  }, { passive: false });
  cv.addEventListener('keydown', ev => {
    const c = clip(); if (!c) return;
    if (ev.key === 'Escape') { cv.blur(); return; }
    const k = kind(c), key = k === 'note' ? (Array.isArray(st.sel) ? 'bend' : 'notes') : k === 'level' || k === 'map' ? ptsKey(c) : 'segs', list = P(c, key), i = list.indexOf(st.sel);
    if (i < 0) return;
    const name = defOf(c.type).name;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { commit(c, key, list.filter((_, j) => j !== i), `${name}: delete`); st.sel = null; ev.preventDefault(); return; }
    if (key !== 'notes') return;
    const n = { ...st.sel }, q = snapQ(ev.shiftKey);
    if (ev.key === 'ArrowUp') n.p = Math.min(127, n.p + (ev.shiftKey ? 12 : 1));
    else if (ev.key === 'ArrowDown') n.p = Math.max(0, n.p - (ev.shiftKey ? 12 : 1));
    else if (ev.key === 'ArrowRight') n.t = Math.min(c.w - n.d, n.t + q);
    else if (ev.key === 'ArrowLeft') n.t = Math.max(0, n.t - q);
    else return;
    ev.preventDefault();
    const next = list.slice(); next[i] = n; st.sel = n;
    commit(c, 'notes', next, `${name}: nudge ${noteName(n.p)}`);
  });

  app.on(w => { if (w === 'select' || w === 'change' || w === 'load' || w === 'live') sync(); if (w !== 'hover') render(); });
  window.addEventListener('resize', render);
}
