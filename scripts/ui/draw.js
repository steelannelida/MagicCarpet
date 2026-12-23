// Canvas drawing primitives shared by the grid view and cube draw() hooks.
import { CATEGORY } from '../cubes/categories.js';
import { SIGNALS } from '../cubes/lib.js';

export const FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';
export const MUSIC_FONT = '"Noto Music","Apple Symbols","Segoe UI Symbol",serif';
export const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
export const catHue = def => (CATEGORY[def.category] || { hue: 210 }).hue;
export const typeColor = (type, l = 62, a = 1) => (type && type !== 'any' && SIGNALS[type] ? hsl(SIGNALS[type].hue, 85, l, a) : hsl(0, 0, l, a));

export function text(g, s, x, y, size, color, align = 'center', family = FONT, baseline = 'middle') {
  g.font = `${size}px ${family}`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = baseline;
  g.fillText(s, x, y);
}

// Fit text into a width by shrinking the font, down to a minimum size.
export function fitText(g, s, x, y, size, maxW, color, align = 'center', min = 6) {
  g.font = `${size}px ${FONT}`;
  let w = g.measureText(s).width;
  if (w > maxW) size = Math.max(min, size * maxW / w);
  text(g, s, x, y, size, color, align);
}

// ---- symbols: SVG strings rendered to cached images, tinted per colour
const images = new Map();
export function symbolImage(svgStr, color) {
  const key = color + '|' + svgStr;
  let img = images.get(key);
  if (!img) {
    img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svgStr.replaceAll('currentColor', color));
    images.set(key, img);
  }
  return img;
}
// Display name: the matching variant's name when the cube's params equal a variant's preset.
export function nameOf(def, c) {
  if (c && def.variants) for (const v of def.variants) {
    const ps = v.params || {}, ks = v.knobs || [];
    if ((Object.keys(ps).length || ks.length) && Object.entries(ps).every(([k, val]) => (val && typeof val === 'object' ? JSON.stringify(c.params[k]) === JSON.stringify(val) : c.params[k] === val)) && ks.every((val, i) => c.knobs[i] === val) && (!v.size || !v.size.w || v.size.w === c.w)) return v.name;
  }
  return def.name;
}
export const symbolOf = (def, c) => (typeof def.symbol === 'function' ? def.symbol(c || { params: {} }) : def.symbol);
export function drawSymbol(g, svgStr, x, y, size, color) {
  const img = symbolImage(svgStr, color);
  if (img.complete && img.naturalWidth) g.drawImage(img, x - size / 2, y - size / 2, size, size);
}

// ---- knobs. Geometry inside one cell rect r = {x, y, s}.
export const knobGeom = r => ({ x: r.x + r.s / 2, y: r.y + r.s * 0.54, R: r.s * 0.22 });

export function knobFraction(k, v) {
  if (!isFinite(v)) return v > 0 ? 1 : 0;
  const t = k.scale === 'log' ? Math.log(Math.max(v, k.min) / k.min) / Math.log(k.max / k.min) : (v - k.min) / (k.max - k.min);
  return Math.min(1, Math.max(0, t));
}
export function fromFraction(k, t) {
  t = Math.min(1, Math.max(0, t));
  return k.scale === 'log' ? k.min * Math.pow(k.max / k.min, t) : k.min + (k.max - k.min) * t;
}
export function formatKnob(k, v) {
  if (k.fmt) return k.fmt(v);
  if (!isFinite(v)) return (v > 0 ? '∞' : '-∞');
  const s = Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : +v.toFixed(3) + '';
  return k.unit ? s + ' ' + k.unit : s;
}

export function drawArcKnob(g, r, k, v, hue, dim = 1) {
  const { x, y, R } = knobGeom(r), t = knobFraction(k, v);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, a = a0 + (a1 - a0) * t;
  g.lineCap = 'round'; g.lineWidth = Math.max(2, r.s * 0.035);
  g.strokeStyle = hsl(hue, 25, 26, dim); g.beginPath(); g.arc(x, y, R, a0, a1); g.stroke();
  g.strokeStyle = hsl(hue, 85, 62, dim); g.beginPath(); g.arc(x, y, R, a0, a); g.stroke();
  g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.35, y + Math.sin(a) * R * 0.35); g.lineTo(x + Math.cos(a) * R * 0.85, y + Math.sin(a) * R * 0.85); g.stroke();
  fitText(g, formatKnob(k, v), x, r.y + r.s * 0.88, r.s * 0.13, r.s * 0.92, hsl(hue, 50, 82, dim));
}

export function drawNumberKnob(g, r, k, v, hue, dim = 1) {
  const [a, b] = k.part || [0, 1];
  fitText(g, formatKnob(k, v), r.x + r.s * (a + b) / 2, r.y + r.s * 0.56, r.s * 0.24, r.s * (b - a) * 0.86, hsl(hue, 60, 85, dim));
}

// ---- staff notation for pitch knobs (MIDI note numbers)
// Natural/flat spelling per pitch class -> [letter index C=0..B=6, flat?]. dsi = diatonic step index.
const SPELL = [[0, 0], [1, 1], [1, 0], [2, 1], [2, 0], [3, 0], [4, 1], [4, 0], [5, 1], [5, 0], [6, 1], [6, 0]];
export function spell(midi) {
  const n = Math.round(midi), [l, flat] = SPELL[((n % 12) + 12) % 12];
  return { dsi: (Math.floor(n / 12) - 1) * 7 + l, flat };
}
export function noteName(midi) {
  const n = Math.round(midi), cents = Math.round((midi - n) * 100), [l, flat] = SPELL[((n % 12) + 12) % 12];
  return 'CDEFGAB'[l] + (flat ? '♭' : '') + (Math.floor(n / 12) - 1) + (cents ? (cents > 0 ? '+' : '') + cents + 'c' : '');
}
const G = '\u{1D11E}', F = '\u{1D122}';
// bottom = dsi of the bottom staff line (sounding pitch); mark = line the clef curls around; ott = octave mark.
const CLEFS = {
  bass15:   { bottom: 4,  glyph: F, mark: 8,  ott: '15', below: true },
  bass8:    { bottom: 11, glyph: F, mark: 15, ott: '8',  below: true },
  bass:     { bottom: 18, glyph: F, mark: 22 },
  treble:   { bottom: 30, glyph: G, mark: 32 },
  treble8:  { bottom: 37, glyph: G, mark: 39, ott: '8' },
  treble15: { bottom: 44, glyph: G, mark: 46, ott: '15' },
};
const inWindow = (k, dsi) => dsi >= CLEFS[k].bottom - 5 && dsi <= CLEFS[k].bottom + 13;
const clefState = new Map();         // cube id -> clef key (display only, with hysteresis)
function clefFor(id, dsi) {
  let k = clefState.get(id);
  if (k && inWindow(k, dsi)) return k;
  // first pick: a plain clef when the note fits one (treble preferred); octave clefs only beyond both
  if (!k && (inWindow('treble', dsi) || inWindow('bass', dsi))) {
    k = inWindow('treble', dsi) && Math.abs(dsi - 34) <= Math.abs(dsi - 22) || !inWindow('bass', dsi) ? 'treble' : 'bass';
    clefState.set(id, k);
    return k;
  }
  let best = 'treble', bd = Infinity;
  for (const key in CLEFS) if (inWindow(key, dsi)) { const d = Math.abs(dsi - (CLEFS[key].bottom + 4)); if (d <= bd) { bd = d; best = key; } }   // ties go to the higher clef
  clefState.set(id, best);
  return best;
}

// Rhythm of a clip's notes [{t, d, p}] (columns; one column = a quarter) over `cells` columns: a list of events
// {at, len (fractions of the whole), v (value in quarters), dot, tie (tied to the next), rest, p} plus a tuplet number or 0.
const POW2 = [4, 2, 1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
// Split a duration (quarters) into plain or dotted values, largest first; null when it is not a multiple of 1/32.
function split(q) {
  if (Math.abs(q * 32 - Math.round(q * 32)) > 1e-6) return null;
  const out = [];
  while (q > 1e-9) {
    const v = POW2.find(x => x <= q + 1e-9), dot = v < 4 && q >= v * 1.5 - 1e-9;
    out.push([v, dot]); q -= dot ? v * 1.5 : v;
  }
  return out;
}
export function rhythm(notes, cells) {
  const ev = [];
  let at = 0, tuplet = 0, run = 0;
  const push = (q, p, isRest) => {
    const parts = split(q);
    if (parts && (isRest || parts.length <= 4)) { run = 0; parts.forEach(([v, dot], i) => { const l = dot ? v * 1.5 : v; ev.push({ at: at / cells, len: l / cells, v, dot, tie: !isRest && i < parts.length - 1, rest: isRest, p }); at += l; }); return; }
    const v = POW2.find(x => x <= q + 1e-9) || POW2[POW2.length - 1];      // not a plain value: a tuplet member
    if (!isRest) { run++; if (!tuplet || run > tuplet) tuplet = run; }
    ev.push({ at: at / cells, len: q / cells, v, dot: false, tie: false, rest: isRest, p }); at += q;
  };
  for (const n of notes.slice().sort((x, y) => x.t - y.t)) {
    if (n.t < at - 1e-9) continue;                                              // overlapping: the later start wins in play, skip here
    if (n.t > at + 1e-9) push(n.t - at, null, true);
    push(Math.min(n.d, cells - n.t), n.p, false);
  }
  if (cells - at > 1e-9) push(cells - at, null, true);
  return { ev, tuplet: tuplet > 1 ? tuplet : 0 };
}
// Rests drawn as shapes (music fonts often lack the rest glyphs). my = middle line, v = value in quarters.
function drawRest(g, x, my, sp, v, dot, ink) {
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = Math.max(1.5, sp * 0.28); g.lineJoin = 'round';
  if (v >= 4) g.fillRect(x - sp * 0.6, my - sp, sp * 1.2, sp * 0.5);
  else if (v >= 2) g.fillRect(x - sp * 0.6, my - sp * 0.5, sp * 1.2, sp * 0.5);
  else if (v >= 1) {
    g.beginPath(); g.moveTo(x - sp * 0.3, my - sp * 1.5); g.lineTo(x + sp * 0.35, my - sp * 0.6); g.lineTo(x - sp * 0.3, my + sp * 0.1);
    g.lineTo(x + sp * 0.35, my + sp * 0.8); g.quadraticCurveTo(x - sp * 0.6, my + sp * 0.6, x, my + sp * 1.5); g.stroke();
  } else {
    const n = Math.round(Math.log2(1 / v)), top = my - sp * 0.9, bot = my + sp * (0.6 + 0.5 * n);
    g.lineWidth = Math.max(1, sp * 0.16);
    g.beginPath(); g.moveTo(x + sp * 0.5 + n * sp * 0.1, top); g.lineTo(x - sp * 0.1, bot); g.stroke();
    for (let k = 0; k < n; k++) {
      const t = k * sp * 0.9, ex = x + sp * 0.5 + (n - k) * sp * 0.1 - k * sp * 0.1, ey = top + t;
      g.beginPath(); g.arc(ex - sp * 0.75, ey + sp * 0.05, sp * 0.26, 0, 7); g.fill();
      g.beginPath(); g.moveTo(ex - sp * 0.75, ey + sp * 0.2); g.quadraticCurveTo(ex - sp * 0.3, ey + sp * 0.4, ex, ey); g.stroke();
    }
  }
  if (dot) { g.beginPath(); g.arc(x + sp * 1.1, my - sp * 0.5, sp * 0.22, 0, 7); g.fill(); }
}

// A clip's notes (or rests when off) on a five-line staff running edge to edge over `cells` cells.
// opts: {id, on, active, pos (0..1 playhead over the whole length, or null), hue, cells, label (bool)}
export function drawStaff(g, r, notes, o) {
  const ps = notes.map(n => n.p), mid = ps.length ? (Math.min(...ps) + Math.max(...ps)) / 2 : 60;
  const clef = CLEFS[clefFor(o.id, spell(mid).dsi)], s = r.s, sp = s * 0.08, hue = o.hue;
  const cells = o.cells || 1, W = s * cells;
  const bottomY = r.y + s * 0.52 + 2 * sp, yOf = d => bottomY - (d - clef.bottom) * sp / 2, dim = o.on ? 1 : 0.45;
  g.lineWidth = 1; g.strokeStyle = hsl(hue, 25, 42, dim); g.beginPath();
  for (let k = 0; k < 5; k++) { const y = Math.round(yOf(clef.bottom + 2 * k)) + 0.5; g.moveTo(r.x, y); g.lineTo(r.x + W, y); }
  g.stroke();
  text(g, clef.glyph, r.x + s * 0.17, yOf(clef.mark) + (clef.glyph === G ? sp * 0.8 : 0), sp * 7.2, hsl(hue, 30, 62, dim), 'center', MUSIC_FONT);
  if (clef.ott) text(g, clef.ott, r.x + s * 0.17, clef.below ? bottomY + sp * 1.5 : r.y + s * 0.2, s * 0.1, hsl(hue, 30, 62, dim));
  const { ev, tuplet } = rhythm(notes, cells);
  const x0 = r.x + s * 0.36, span = r.x + W - s * 0.06 - x0;
  const xOf = e => x0 + span * (e.at + e.len / 2);
  const heads = ev.filter(e => !e.rest), n = heads.length;
  const sps = heads.map(e => spell(e.p)), dsis = sps.map(x => x.dsi);
  const xs = heads.map((e, k) => xOf(e) + (sps[k].flat ? s * 0.05 : 0));
  const rx = sp * 0.68, ry = sp * 0.5, lit = o.active && o.on;
  const ink = hsl(hue, 90, lit ? 75 : 62, dim), my = yOf(clef.bottom + 4);
  for (const e of ev) if (e.rest || !o.on) drawRest(g, xOf(e), my, sp, e.v, e.dot, e.rest ? hsl(hue, 60, 62, dim) : ink);   // off: rests instead of notes
  if (o.on && n) {
    g.strokeStyle = hsl(hue, 25, 55, dim); g.beginPath();         // ledger lines
    xs.forEach((x, k) => {
      for (let d = clef.bottom - 2; d >= dsis[k]; d -= 2) { const y = Math.round(yOf(d)) + 0.5; g.moveTo(x - rx * 1.7, y); g.lineTo(x + rx * 1.7, y); }
      for (let d = clef.bottom + 10; d <= dsis[k]; d += 2) { const y = Math.round(yOf(d)) + 0.5; g.moveTo(x - rx * 1.7, y); g.lineTo(x + rx * 1.7, y); }
    });
    g.stroke();
    // stems all one way (by the average pitch); beams join the notes when all are shorter than a quarter
    const avg = dsis.reduce((a, b) => a + b, 0) / n, up = avg < clef.bottom + 4, dir = up ? -1 : 1, beamed = n > 1 && heads.every(e => e.v < 1);
    const nb = e => Math.round(Math.log2(1 / e.v)), beams = beamed ? Math.min(...heads.map(nb)) : 0;
    const extra = sp * Math.max(0, (beamed ? Math.max(...heads.map(nb)) : 0) - 1) * 0.8;
    const ys = dsis.map(d => yOf(d)), beamY = up ? Math.min(...ys) - sp * 3.6 - extra : Math.max(...ys) + sp * 3.6 + extra;
    const stemEnd = k => (beamed ? beamY : ys[k] + dir * (sp * 3.6 + extra));
    g.save();
    if (lit) { g.shadowColor = hsl(hue, 100, 60); g.shadowBlur = s * 0.2; }
    g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 1.6;
    const sx = x => x + (up ? rx * 0.93 : -rx * 0.93);
    heads.forEach((e, k) => {
      const ny = ys[k];
      g.beginPath(); g.ellipse(xs[k], ny, rx, ry, -0.35, 0, Math.PI * 2);
      if (e.v >= 2) { g.lineWidth = 1.4; g.stroke(); g.lineWidth = 1.6; } else g.fill();
      if (e.v < 4) { g.beginPath(); g.moveTo(sx(xs[k]), ny + dir * ry * 0.3); g.lineTo(sx(xs[k]), stemEnd(k)); g.stroke(); }
      if (e.v < 1 && !beamed) for (let f = 0; f < nb(e); f++) {      // flags
        const fy = stemEnd(k) - dir * f * sp * 0.8;
        g.beginPath(); g.moveTo(sx(xs[k]), fy); g.quadraticCurveTo(sx(xs[k]) + rx * 1.4, fy - dir * sp * 1.2, sx(xs[k]) + rx * 0.9, fy - dir * sp * 2.4); g.stroke();
      }
      if (e.dot) { g.beginPath(); g.arc(xs[k] + rx * 1.8, ny - (((dsis[k] - clef.bottom) & 1) ? 0 : sp * 0.5), sp * 0.22, 0, 7); g.fill(); }
      if (e.tie && k + 1 < n) { g.lineWidth = 1.1; g.beginPath(); g.moveTo(xs[k] + rx, ny - dir * ry * 1.6); g.quadraticCurveTo((xs[k] + xs[k + 1]) / 2, ny - dir * sp * 1.7, xs[k + 1] - rx, ys[k + 1] - dir * ry * 1.6); g.stroke(); g.lineWidth = 1.6; }
      if (sps[k].flat) text(g, '♭', xs[k] - rx * 2.4, ny - sp * 0.2, sp * 2.6, ink);
    });
    for (let b = 0; b < beams; b++) {
      const y = beamY - dir * b * sp * 0.8;
      g.fillRect(Math.min(sx(xs[0]), sx(xs[n - 1])) - 0.8, y - (up ? 0 : sp * 0.45), Math.abs(sx(xs[n - 1]) - sx(xs[0])) + 1.6, sp * 0.45);
    }
    if (beamed) heads.forEach((e, k) => {                         // shorter notes: partial beams towards a neighbour
      for (let b = beams; b < nb(e); b++) {
        const y = beamY - dir * b * sp * 0.8, x = sx(xs[k]), w = rx * 1.8 * (k > 0 ? -1 : 1);
        g.fillRect(Math.min(x, x + w) - (k > 0 ? 0 : 0.8), y - (up ? 0 : sp * 0.45), Math.abs(w) + 0.8, sp * 0.45);
      }
    });
    g.restore();
    if (tuplet) {
      const ty = up ? beamY - sp * 1.6 : Math.min(yOf(clef.bottom + 8), Math.min(...ys)) - sp * 1.8;
      text(g, String(tuplet), (xs[0] + xs[n - 1]) / 2 + (up ? rx : -rx), ty, sp * 2, hsl(hue, 50, 75, dim), 'center', FONT);
    }
  }
  if (o.pos != null) {
    const x = r.x + o.pos * W;
    g.strokeStyle = hsl(hue, 60, 80, 0.5); g.beginPath(); g.moveTo(x, r.y + s * 0.2); g.lineTo(x, r.y + s * 0.86); g.stroke();
  }
  if (o.label !== false && ps.length) {
    const lo = Math.min(...ps), hi = Math.max(...ps);
    fitText(g, lo === hi ? noteName(lo) + ' · ' + hzText(lo) : noteName(lo) + '–' + noteName(hi), r.x + W / 2, r.y + s * 0.93, s * 0.1, Math.min(W, s * 2) * 0.94, hsl(hue, 25, 60, dim));
  }
}
const hzText = m => { const f = 440 * Math.pow(2, (m - 69) / 12); return (f < 100 ? f.toFixed(1) : f.toFixed(0)) + ' Hz'; };

// Parse a typed knob value: numbers, inf, note names (C4, Eb3, F#5) for pitch knobs.
export function parseValue(str, k) {
  const t = str.trim().toLowerCase();
  if (t === 'inf' || t === '∞' || t === '+inf') return Infinity;
  if (t === '-inf' || t === '-∞') return -Infinity;
  const m = /^([a-g])([#b♭]?)(-?\d+)$/.exec(t);
  if (m && k.unit === 'note') {
    const pc = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0);
    return (+m[3] + 1) * 12 + pc;
  }
  let v = parseFloat(t);
  if (!Number.isFinite(v)) return null;
  if (/ms$/.test(t) && k.unit === 's') v /= 1000;
  if (/k(hz)?$/.test(t) && k.unit === 'Hz') v *= 1000;
  return v;
}
