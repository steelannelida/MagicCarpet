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
    const ps = v.params || {};
    if (Object.keys(ps).length && Object.entries(ps).every(([k, val]) => c.params[k] === val)) return v.name;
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
  fitText(g, formatKnob(k, v), r.x + r.s / 2, r.y + r.s * 0.56, r.s * 0.24, r.s * 0.86, hsl(hue, 60, 85, dim));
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

// A quarter note on a five-line staff spanning the cell edge to edge.
// opts: {id, on, active, playhead (0..1 or null), hue, label (bool)}
export function drawStaff(g, r, midi, o) {
  const { dsi, flat } = spell(midi), clef = CLEFS[clefFor(o.id, dsi)], s = r.s, sp = s * 0.08, hue = o.hue;
  const bottomY = r.y + s * 0.52 + 2 * sp, yOf = d => bottomY - (d - clef.bottom) * sp / 2, dim = o.on ? 1 : 0.45;
  g.lineWidth = 1; g.strokeStyle = hsl(hue, 25, 42, dim); g.beginPath();
  for (let k = 0; k < 5; k++) { const y = Math.round(yOf(clef.bottom + 2 * k)) + 0.5; g.moveTo(r.x, y); g.lineTo(r.x + s, y); }
  g.stroke();
  text(g, clef.glyph, r.x + s * 0.17, yOf(clef.mark) + (clef.glyph === G ? sp * 0.8 : 0), sp * 7.2, hsl(hue, 30, 62, dim), 'center', MUSIC_FONT);
  if (clef.ott) text(g, clef.ott, r.x + s * 0.17, clef.below ? bottomY + sp * 1.5 : r.y + s * 0.2, s * 0.1, hsl(hue, 30, 62, dim));
  const nx = r.x + s * 0.64, ny = yOf(dsi), rx = sp * 0.68, ry = sp * 0.5;
  g.strokeStyle = hsl(hue, 25, 55, dim); g.beginPath();
  for (let d = clef.bottom - 2; d >= dsi; d -= 2) { const y = Math.round(yOf(d)) + 0.5; g.moveTo(nx - rx * 1.7, y); g.lineTo(nx + rx * 1.7, y); }
  for (let d = clef.bottom + 10; d <= dsi; d += 2) { const y = Math.round(yOf(d)) + 0.5; g.moveTo(nx - rx * 1.7, y); g.lineTo(nx + rx * 1.7, y); }
  g.stroke();
  const ink = hsl(hue, 90, o.active && o.on ? 75 : 62, dim);
  g.save();
  if (o.active && o.on) { g.shadowColor = hsl(hue, 100, 60); g.shadowBlur = s * 0.2; }
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(nx, ny, rx, ry, -0.35, 0, Math.PI * 2);
  if (o.on) g.fill(); else g.stroke();
  const up = dsi < clef.bottom + 4, sx = nx + (up ? rx * 0.93 : -rx * 0.93);
  g.beginPath(); g.moveTo(sx, ny + (up ? -ry * 0.3 : ry * 0.3)); g.lineTo(sx, ny + (up ? -sp * 3.6 : sp * 3.6)); g.stroke();
  g.restore();
  if (flat) text(g, '♭', nx - rx * 2.4, ny - sp * 0.2, sp * 2.6, ink);
  if (o.playhead != null) {
    const x = r.x + o.playhead * s;
    g.strokeStyle = hsl(hue, 60, 80, 0.5); g.beginPath(); g.moveTo(x, r.y + s * 0.2); g.lineTo(x, r.y + s * 0.86); g.stroke();
  }
  if (o.label !== false) fitText(g, noteName(midi) + ' · ' + hzText(midi), r.x + s / 2, r.y + s * 0.93, s * 0.1, s * 0.94, hsl(hue, 25, 60, dim));
}
const hzText = m => { const f = 440 * Math.pow(2, (m - 69) / 12); return (f < 100 ? f.toFixed(1) : f.toFixed(0)) + ' Hz'; };

// Parse a typed knob value: numbers, inf, note names (C4, Eb3, F#5) for pitch knobs.
export function parseValue(str, k) {
  const t = str.trim().toLowerCase();
  if (t === 'inf' || t === '∞' || t === '+inf') return Infinity;
  if (t === '-inf' || t === '-∞') return -Infinity;
  const m = /^([a-g])([#b♭]?)(-?\d+)$/.exec(t);
  if (m && (k.ui === 'staff' || k.unit === 'note')) {
    const pc = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0);
    return (+m[3] + 1) * 12 + pc;
  }
  let v = parseFloat(t);
  if (!Number.isFinite(v)) return null;
  if (/ms$/.test(t) && k.unit === 's') v /= 1000;
  if (/k(hz)?$/.test(t) && k.unit === 'Hz') v *= 1000;
  return v;
}
