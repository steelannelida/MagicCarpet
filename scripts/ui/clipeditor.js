// The clip editor: a piano roll in the bottom panel for the selected clip (one voice at a time).
// Time runs in columns of the clip (the sequencer steps above it); the grid snaps to quarter columns.
import { defOf } from '../model/cube.js';
import { hsl, catHue, noteName } from './draw.js';

const CLIP = 'sequencing/clip', KEYW = 44, ROWH = 11, BLACK = new Set([1, 3, 6, 8, 10]);

export function initClipEditor(app) {
  const bottom = document.getElementById('bottom'), info = document.getElementById('info');
  const root = document.createElement('div');
  root.id = 'clip-editor'; root.hidden = true;
  root.innerHTML = `<div class="bar"><b>Clip</b> <span class="size"></span> <span class="voices"></span>
    <button class="rec" title="Record from the computer keyboard (M) at the playhead while the engine runs">● Rec</button>
    <span class="hint">click: add · drag: move · drag the end: length · double-click / ⌫: delete · arrows: nudge · Shift: fine · wheel: pitch</span></div>
    <canvas tabindex="0" data-own-keys></canvas>`;
  bottom.insertBefore(root, info.nextSibling);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), recBtn = root.querySelector('.rec');
  const st = { id: null, voice: 0, top: new Map(), sel: null, armed: false, lastLen: 1, held: new Map() };
  app.clipEditor = st;

  const clip = () => { const c = st.id && app.project.cubes.get(st.id); return c && c.type === CLIP ? c : null; };
  const notesOf = c => c.params.notes || [];
  const setNotes = (c, notes, label, old) => {
    if (label) app.record(label, { op: 'setParam', id: c.id, key: 'notes', value: notes }, { op: 'setParam', id: c.id, key: 'notes', value: old });
    else app.applyLive({ op: 'setParam', id: c.id, key: 'notes', value: notes });
  };
  const commit = (c, notes, label) => app.exec(label, { op: 'setParam', id: c.id, key: 'notes', value: notes });

  // ---- show/hide with the selection
  function sync() {
    const one = app.selection.size === 1 ? app.project.cubes.get([...app.selection][0]) : null;
    const show = !!one && one.type === CLIP;
    if (show && one.id !== st.id) { st.id = one.id; st.sel = null; st.voice = Math.min(st.voice, one.h - 1); }
    if (!show) st.id = null;
    if (show === !root.hidden) return;
    root.hidden = !show; bottom.classList.toggle('clip', show);
    document.documentElement.style.setProperty('--bottom', show ? '300px' : '');
    app.view.resize();
  }

  // ---- geometry
  let W = 0, H = 0;
  const colW = c => (W - KEYW) / c.w;
  const topOf = c => {
    if (!st.top.has(c.id)) {
      const ps = notesOf(c).filter(n => n.v === st.voice).map(n => n.p), mid = ps.length ? (Math.min(...ps) + Math.max(...ps)) / 2 : 60;
      st.top.set(c.id, Math.round(mid + H / ROWH / 2));
    }
    return st.top.get(c.id);
  };
  const xOf = (c, t) => KEYW + t * colW(c), tOf = (c, x) => (x - KEYW) / colW(c);
  const yOf = (c, p) => (topOf(c) - p) * ROWH, pOf = (c, y) => Math.round(topOf(c) - y / ROWH + 0.5);
  const snapQ = fine => (fine ? 1 / 16 : 1 / 4);
  const snap = (t, fine) => Math.round(t / snapQ(fine)) * snapQ(fine);

  function render() {
    const c = clip();
    if (!c || root.hidden) return;
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (Math.round(r.width * dpr) !== cv.width || Math.round(r.height * dpr) !== cv.height) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    W = r.width; H = r.height;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hue = catHue(defOf(CLIP)), top = topOf(c), rows = Math.ceil(H / ROWH) + 1;
    g.fillStyle = '#0a0e14'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < rows; k++) {                                // pitch rows and the keyboard strip
      const p = top - k, y = k * ROWH, black = BLACK.has(((p % 12) + 12) % 12);
      g.fillStyle = black ? '#0c1119' : '#101722'; g.fillRect(KEYW, y, W - KEYW, ROWH);
      g.fillStyle = black ? '#1a2230' : '#c9d3e0'; g.fillRect(0, y, KEYW - 2, ROWH - 1);
      if (p % 12 === 0) { g.fillStyle = '#0a0e14'; g.font = '9px ui-monospace, Menlo, monospace'; g.textBaseline = 'middle'; g.fillText(noteName(p), 3, y + ROWH / 2); g.fillStyle = '#1d2838'; g.fillRect(KEYW, y + ROWH - 1, W - KEYW, 1); }
    }
    for (let q = 0; q <= c.w * 4; q++) {                            // quarter-column lines, columns stronger
      const x = Math.round(xOf(c, q / 4)) + 0.5;
      g.fillStyle = q % 4 ? '#18212e' : '#2c3a50'; g.fillRect(x - 0.5, 0, 1, H);
    }
    for (const n of notesOf(c)) {                                   // other voices faint, this voice solid
      const x = xOf(c, n.t), y = yOf(c, n.p), w = Math.max(3, n.d * colW(c) - 1);
      if (n.v !== st.voice) { g.strokeStyle = hsl(hue, 30, 40); g.strokeRect(x + 0.5, y + 1.5, w - 1, ROWH - 3); continue; }
      g.fillStyle = hsl(hue, 85, n === st.sel ? 78 : 58); g.fillRect(x, y + 1, w, ROWH - 2);
      g.fillStyle = hsl(hue, 60, 30); g.fillRect(x + w - 3, y + 2, 2, ROWH - 4);
    }
    const pos = playhead(c);
    if (pos !== null) { const x = xOf(c, pos); g.fillStyle = hsl(hue, 70, 85, 0.8); g.fillRect(x, 0, 1.5, H); }
    root.querySelector('.size').textContent = `${c.w} column${c.w > 1 ? 's' : ''} · ${notesOf(c).length} notes`;
    const vs = root.querySelector('.voices');
    if (vs.dataset.key !== c.id + ':' + c.h + ':' + st.voice) {
      vs.dataset.key = c.id + ':' + c.h + ':' + st.voice; vs.textContent = '';
      if (c.h > 1) for (let v = 0; v < c.h; v++) {
        const b = document.createElement('button'); b.textContent = 'voice ' + (v + 1); b.className = v === st.voice ? 'on' : '';
        b.onclick = () => { st.voice = v; st.sel = null; st.top.delete(c.id); render(); };
        vs.append(b);
      }
    }
    recBtn.classList.toggle('on', st.armed);
  }
  // Where the header is in the clip (columns), from the live S outputs; null when not playing.
  function playhead(c) {
    for (let j = 0; j < c.w; j++) { const l = app.view.live(c.id, 'S' + j); if (l && l.last > 0) return j + l.last; }
    return null;
  }

  // ---- pointer editing
  const hitNote = (c, x, y) => {
    const t = tOf(c, x), p = pOf(c, y);
    let best = null;
    for (const n of notesOf(c)) if (n.v === st.voice && n.p === p && t >= n.t && t <= n.t + n.d) best = n;
    if (!best) return null;
    return { n: best, edge: xOf(c, best.t + best.d) - x < 7 };
  };
  let drag = null;
  cv.addEventListener('pointerdown', ev => {
    const c = clip(); if (!c || ev.button !== 0) return;
    cv.focus();
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (x < KEYW) return;
    const old = notesOf(c), h = hitNote(c, x, y);
    if (h) { st.sel = h.n; drag = { mode: h.edge ? 'len' : 'move', old, i: old.indexOf(h.n), x, y, base: { ...h.n }, moved: false }; }
    else {
      const t = Math.min(c.w - 1 / 16, Math.floor(tOf(c, x) / snapQ(ev.shiftKey)) * snapQ(ev.shiftKey));
      const n = { t, d: Math.min(st.lastLen, c.w - t), p: pOf(c, y), v: st.voice };
      const notes = [...old, n];
      setNotes(c, notes);
      st.sel = n; drag = { mode: 'len', old, i: notes.length - 1, x, y, base: { ...n }, moved: true, created: true };
    }
    try { cv.setPointerCapture(ev.pointerId); } catch {}
    render();
  });
  cv.addEventListener('pointermove', ev => {
    const c = clip(); if (!c || !drag) return;
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, b = drag.base;
    if (Math.hypot(x - drag.x, y - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    const dt = (x - drag.x) / colW(c), n = { ...b };
    if (drag.mode === 'move') {
      n.t = Math.max(0, Math.min(c.w - Math.min(b.d, 1 / 16), snap(b.t + dt, ev.shiftKey)));
      n.d = Math.min(b.d, c.w - n.t);
      n.p = Math.max(0, Math.min(127, b.p + Math.round((drag.y - y) / ROWH)));
    } else n.d = Math.max(snapQ(ev.shiftKey), Math.min(c.w - b.t, snap(b.t + b.d + dt, ev.shiftKey) - b.t));
    const notes = notesOf(c).slice(); notes[drag.i] = n; st.sel = n;
    setNotes(c, notes);
    render();
  });
  cv.addEventListener('pointerup', () => {
    const c = clip(), d = drag; drag = null;
    if (!c || !d || !d.moved) return;
    const n = notesOf(c)[d.i];
    if (d.mode === 'len' || d.created) st.lastLen = n.d;
    setNotes(c, notesOf(c), d.created ? `clip: add ${noteName(n.p)}` : d.mode === 'move' ? `clip: move ${noteName(n.p)}` : `clip: length ${+n.d.toFixed(3)}`, d.old);
  });
  cv.addEventListener('dblclick', ev => {
    const c = clip(); if (!c) return;
    const r = cv.getBoundingClientRect(), h = hitNote(c, ev.clientX - r.left, ev.clientY - r.top);
    if (h) { commit(c, notesOf(c).filter(n => n !== h.n), `clip: delete ${noteName(h.n.p)}`); st.sel = null; }
  });
  cv.addEventListener('wheel', ev => {
    const c = clip(); if (!c) return;
    ev.preventDefault();
    st.top.set(c.id, Math.max(10, Math.min(127, topOf(c) - Math.sign(ev.deltaY) * (ev.shiftKey ? 12 : 2))));
    render();
  }, { passive: false });
  cv.addEventListener('keydown', ev => {
    const c = clip(); if (!c) return;
    const i = notesOf(c).indexOf(st.sel);
    if (ev.key === 'Escape') { cv.blur(); return; }
    if (i < 0) return;
    const n = { ...st.sel }, q = snapQ(ev.shiftKey);
    if (ev.key === 'Delete' || ev.key === 'Backspace') { commit(c, notesOf(c).filter((_, k) => k !== i), `clip: delete ${noteName(n.p)}`); st.sel = null; ev.preventDefault(); return; }
    if (ev.key === 'ArrowUp') n.p = Math.min(127, n.p + (ev.shiftKey ? 12 : 1));
    else if (ev.key === 'ArrowDown') n.p = Math.max(0, n.p - (ev.shiftKey ? 12 : 1));
    else if (ev.key === 'ArrowRight') n.t = Math.min(c.w - n.d, n.t + q);
    else if (ev.key === 'ArrowLeft') n.t = Math.max(0, n.t - q);
    else return;
    ev.preventDefault();
    const notes = notesOf(c).slice(); notes[i] = n; st.sel = n;
    commit(c, notes, `clip: nudge ${noteName(n.p)}`);
  });

  // ---- recording from the computer keyboard at the playhead
  recBtn.onclick = () => { st.armed = !st.armed; if (st.armed && !app.stats) app.toast('start the engine; notes are recorded while the clip plays'); render(); };
  app.onNote = (type, p) => {
    const c = clip();
    if (!c || !st.armed) return;
    const pos = playhead(c);
    if (type === 'on') { if (pos !== null) st.held.set(p, Math.min(c.w - 1 / 4, Math.floor(pos * 4) / 4)); return; }
    if (!st.held.has(p)) return;
    const t = st.held.get(p); st.held.delete(p);
    let end = pos === null ? c.w : pos;
    if (end < t) end = c.w;                                         // wrapped past the clip's end: hold to the end
    const d = Math.max(1 / 4, Math.min(c.w - t, Math.round((end - t) * 4) / 4));
    commit(c, [...notesOf(c), { t, d, p, v: st.voice }], `clip: record ${noteName(p)}`);
  };

  app.on(w => { if (w === 'select' || w === 'change' || w === 'load' || w === 'live') sync(); if (w !== 'hover') render(); });
  window.addEventListener('resize', render);
}
