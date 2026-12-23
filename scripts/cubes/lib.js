// Shared helpers for cube definitions. Must stay DOM-free: it is imported by the audio worklet too.

export const BLOCK = 128;
export const TAU = 2 * Math.PI;

// ---- signal types (spec/signals.md). hue is used for edge colouring in the UI.
export const SIGNALS = {
  ramp:  { name: 'ramp',  letter: 'R', hue: 190, help: 'time within an interval: (0,1] while running, 0 = off' },
  time:  { name: 'time',  letter: 'T', hue: 150, help: 'time from a fixed moment: seconds in (0,+inf), 0 = off' },
  note:  { name: 'note',  letter: 'O', hue: 38,  help: 'wrapped phase (0,1] at the note frequency, 0 = off' },
  level: { name: 'level', letter: 'L', hue: 220, help: 'any number: level, multiplier, frequency, pitch...' },
  audio: { name: 'audio', letter: 'A', hue: 320, help: 'audio, nominally -1..1' },
  any:   { name: 'any',   letter: '*', hue: 0,   help: 'takes any signal' },
};

// ---- ports
// A port entry is null (undeclared: the output passes its opposite input through) or {type, enabled?, name?}.
export const port = (type, opts = {}) => ({ type, ...opts });
export const off = (type, opts = {}) => ({ type, enabled: false, ...opts });   // input disabled by default
export const fill = (n, v) => Array.from({ length: n }, (_, i) => (typeof v === 'function' ? v(i) : v));
// Output type that follows the type connected to an input, e.g. same('W0').
export const same = (inp, fallback = 'level') => ({ type: 'same:' + inp, fallback });

// Port signature in the 1-letter notation, main flow first: W, E, then N, S. "WAEANL" = audio in on W and out on E,
// level on N. An output that follows an input takes that input's letter; a side with several types lists each once.
export function signature(ports) {
  const letter = (t, side) => {
    if (t.startsWith('same:')) { const s = t.slice(5), d = ports[s[0]] && ports[s[0]][+s.slice(1)]; return d ? letter(d.type) : '*'; }
    return SIGNALS[t] ? SIGNALS[t].letter : '*';
  };
  let out = '';
  for (const side of ['W', 'E', 'N', 'S']) {
    const ls = [...new Set((ports[side] || []).filter(Boolean).map(p => letter(p.type)))];
    if (ls.length) out += side + ls.join('');
  }
  return out;
}

// ---- knobs
// {cell:[x,y], name, unit, min, max, def, step, scale:'lin'|'log'|'int', ui:'arc'|'number'|'staff', fmt, soft}
// soft: typed values may leave [min,max]; the arc clamps.
export const knob = (x, y, o) => ({ cell: [x, y], scale: 'lin', ui: 'arc', unit: '', ...o });

// ---- numbers
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const finite = x => (x === x && x !== Infinity && x !== -Infinity ? x : 0);   // NaN/inf -> 0
export const dbToGain = db => (db <= -60 ? 0 : Math.pow(10, db / 20));
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export const ftom = f => 69 + 12 * Math.log2(f / 440);

// Wrap into (0,1]: the ramp/note convention. 0 stays 0 only if the caller handles "off" separately.
export const wrap01 = x => { const y = x - Math.ceil(x) + 1; return y > 1 ? y - 1 : y; };

// Bring x into 0..1 when it leaves it: 'continue' (as is), 'clamp', 'wrap' (to (0,1]) or 'fold' (back and forth).
export const RANGES = ['continue', 'clamp', 'wrap', 'fold'];
export const inRange = (x, mode) => {
  if (mode === 'clamp') return x < 0 ? 0 : x > 1 ? 1 : x;
  if (mode === 'wrap') return wrap01(x);
  if (mode === 'fold') { const f = x - 2 * Math.floor(x / 2); return f > 1 ? 2 - f : f; }
  return x;
};
export const rangeParam = def => ({ key: 'range', name: 'out of range', type: 'enum', def, options: RANGES.map(v => ({ value: v, label: v })) });

// Increment of a wrapped phase between two samples (0..1). From off (prev = 0) the increment is x itself.
export const phaseInc = (prev, x) => { if (prev <= 0) return x; const d = x - prev; return d < 0 ? d + 1 : d; };

// A trigger: the signal turns on (0 -> positive) or restarts (drops while staying positive).
export const isTrigger = (prev, x) => x > 0 && (prev <= 0 || x < prev);

// Deterministic PRNG (xorshift32) for noise etc.
export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hash = str => { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---- formatting helpers for knobs
export const fmt = {
  num: v => (v === Infinity ? '∞' : v === -Infinity ? '-∞' : Math.abs(v) >= 1000 ? v.toFixed(0) : Math.abs(v) >= 100 ? v.toFixed(1) : +v.toFixed(3) + ''),
  db: v => (v <= -60 ? '-inf' : v.toFixed(1)) + ' dB',
  hz: v => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 1 : 2) + ' kHz' : v >= 10 ? v.toFixed(1) + ' Hz' : v.toFixed(2) + ' Hz'),
  s: v => (v < 1 ? (v * 1000).toFixed(v < 0.01 ? 1 : 0) + ' ms' : v.toFixed(2) + ' s'),
  int: v => String(Math.round(v)),
  x: v => '×' + +v.toFixed(3),
  pct: v => Math.round(v * 100) + '%',
  note: v => { const n = Math.round(v), pc = ((n % 12) + 12) % 12; return ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'][pc] + (Math.floor(n / 12) - 1); },
};

// ---- symbols: inline SVG, 24x24, drawn with currentColor
export const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const svgText = (t, size = 12) => svg(`<text x="12" y="12.5" fill="currentColor" stroke="none" font-family="ui-monospace,Menlo,monospace" font-size="${size}" text-anchor="middle" dominant-baseline="middle">${t}</text>`);
