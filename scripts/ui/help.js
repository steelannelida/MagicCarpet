// The help page: concepts, then every cube by category with its description, ports, a picture of its example
// patch and a live, editable copy of it (one at a time: the app embedded in a frame). Copy puts the example on the
// clipboard for ⌘V in the app.
import { CUBES } from '../cubes/index.js';
import { CATEGORIES } from '../cubes/categories.js';
import { SIGNALS } from '../cubes/lib.js';
import { newCube, portsOf, knobsOf } from '../model/cube.js';
import { Project, computeEdges, resolveTypes } from '../model/project.js';
import { exampleFor } from '../model/examples.js';
import { View } from './view.js';
import { hsl, symbolImage, symbolOf, typeColor, fitText } from './draw.js';

const $ = q => document.querySelector(q);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v);
  e.append(...kids.flat().filter(k => k != null));
  return e;
};

// ---- signals table
$('#signals').append(el('tr', {}, el('th', {}, 'type'), el('th', {}, 'meaning')),
  ...Object.entries(SIGNALS).filter(([k]) => k !== 'any').map(([k, s]) => el('tr', {},
    el('td', {}, el('i', { style: `background:${hsl(s.hue, 85, 62)}` }), s.name), el('td', {}, s.help))));

// ---- a static picture of a project: the real View with a stand-in app
function picture(canvas, json) {
  const project = Project.fromJSON(json), edges = computeEdges(project);
  const app = { project, edges, edgeInto: new Map(edges.map(e => [e.to + ':' + e.inp, e])), types: resolveTypes(project, edges),
    portIndex: new Map(), stats: null, selection: new Set(), overlay: null, cursor: null, tool: 'select' };
  const view = new View(canvas, app);
  view.resize(); view.fit(project.bounds());
  view.s = Math.min(view.s, 64);
  const b = project.bounds(); view.ox = (view.W - b.w * view.s) / 2 - b.x * view.s; view.oy = (view.H - b.h * view.s) / 2 - b.y * view.s;
  view.render();
}

// ---- the cube alone, its inputs and outputs labelled: an arrow in the signal's colour and what the port does.
// Role: the port's own name; an N input in a column with a knob adds to that knob; an undeclared output passes
// its opposite input through.
const LH = 50;
function portLabels(c) {
  const ports = portsOf(c), knobs = knobsOf(c).filter(k => k.ui !== 'none'), out = [];
  const typeName = t => (t.startsWith('same:') ? 'same as ' + t.slice(5) : t === 'any' ? 'any signal' : (SIGNALS[t] || { name: t }).name);
  const colorOf = t => (t.startsWith('same:') ? typeColor((ports[t[5]][+t.slice(6)] || {}).type, 62) : typeColor(t, 62));
  for (const side of ['W', 'N', 'E', 'S']) ports[side].forEach((p, i) => {
    const opp = { E: 'W', S: 'N' }[side];
    if (!p) { if (opp && ports[opp][i]) out.push({ side, i, role: 'pass-through', type: opp === 'W' ? 'from left' : 'from top', color: '#6b7b92', dim: true }); return; }
    const k = side === 'N' && p.type === 'level' && knobs.find(q => q.cell[0] === i && q.cell[1] === 0 && q.name);   // modulation adds to the knob above
    const role = p.name || (k ? '+ ' + k.name : side === 'W' || side === 'N' ? 'in' : 'out');
    out.push({ side, i, role, type: typeName(p.type) + (p.enabled === false ? ' (off)' : ''), color: colorOf(p.type) });
  });
  return out;
}
function diagram(canvas, c) {
  const labels = portLabels(c), m = document.createElement('canvas').getContext('2d');
  m.font = '11px ui-monospace, Menlo, monospace';
  const LW = 60 + Math.max(40, ...labels.filter(l => l.side === 'W' || l.side === 'E').flatMap(l => [l.role, l.type]).map(t => m.measureText(t).width));   // side margins fit the labels
  const s = Math.max(44, Math.min(80, 540 / c.w)), cw = c.w * s, ch = c.h * s;
  canvas.style.width = cw + 2 * LW + 'px'; canvas.style.height = ch + 2 * LH + 'px';
  const project = new Project(); project.cubes.set(c.id, c);
  const app = { project, edges: [], edgeInto: new Map(), types: new Map(), portIndex: new Map(), stats: null, selection: new Set(), overlay: null, cursor: null, tool: 'select' };
  const view = new View(canvas, app);
  view.resize(); view.s = s; view.ox = LW; view.oy = LH; view.drawGrid = () => {};
  view.render();
  const g = view.g, font = '11px ui-monospace, Menlo, monospace';
  g.font = font; g.textBaseline = 'middle'; g.lineWidth = 2;
  const arrow = (x0, y0, x1, y1, color) => {
    const a = Math.atan2(y1 - y0, x1 - x0), h = 6;
    g.strokeStyle = color; g.fillStyle = color;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45)); g.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45)); g.fill();
  };
  const two = (l, x, y, align) => {                               // role above, type below
    g.textAlign = align;
    g.fillStyle = l.dim ? '#6b7b92' : '#cfe3ff'; g.fillText(l.role, x, y - 7);
    g.fillStyle = l.color; g.fillText(l.type, x, y + 7);
  };
  for (const l of labels) {
    const mx = LW + l.i * s + s / 2, my = LH + l.i * s + s / 2;
    if (l.side === 'W') { arrow(LW - 36, my, LW - 3, my, l.color); two(l, LW - 42, my, 'right'); }
    else if (l.side === 'E') { arrow(LW + cw + 3, my, LW + cw + 36, my, l.color); two(l, LW + cw + 42, my, 'left'); }
    else if (l.side === 'N') {
      arrow(mx, LH - 16, mx, LH - 3, l.color);
      g.textAlign = 'center'; g.fillStyle = l.dim ? '#6b7b92' : '#cfe3ff';
      fitText(g, l.role, mx, LH - 38, 11, s - 4, l.dim ? '#6b7b92' : '#cfe3ff'); fitText(g, l.type, mx, LH - 25, 11, s - 4, l.color);
    } else {
      arrow(mx, LH + ch + 3, mx, LH + ch + 16, l.color);
      fitText(g, l.role, mx, LH + ch + 26, 11, s - 4, l.dim ? '#6b7b92' : '#cfe3ff'); fitText(g, l.type, mx, LH + ch + 39, 11, s - 4, l.color);
    }
  }
}

// ---- the one live example
let live = null;                                                    // {card, frame}
function tryIt(card, json) {
  if (live && live.card === card) return;
  if (live) { live.frame.remove(); live.card.classList.remove('live'); }
  const frame = el('iframe', { src: 'index.html?embed', title: 'live example' });
  const send = () => { frame.contentWindow.postMessage({ t: 'cubegrid:load', json, power: true }, location.origin); frame.focus(); };   // focus: the keys play it
  const onMsg = ev => { if (ev.source === frame.contentWindow && ev.data && ev.data.t === 'cubegrid:ready') { send(); window.removeEventListener('message', onMsg); } };
  window.addEventListener('message', onMsg);
  card.querySelector('.stage').append(frame);
  card.classList.add('live');
  live = { card, frame };
}

async function copy(json, btn) {
  const b = new Project(); for (const c of Project.fromJSON(json).cubes.values()) b.cubes.set(c.id, c);
  const bb = b.bounds(), cubes = [...b.cubes.values()].map(c => ({ ...c, x: c.x - bb.x, y: c.y - bb.y }));
  try { await navigator.clipboard.writeText(JSON.stringify({ cubegridClip: { w: bb.w, h: bb.h, cubes } })); btn.textContent = 'copied: ⌘V in the app'; }
  catch { btn.textContent = 'copy failed'; }
  setTimeout(() => { btn.textContent = 'Copy'; }, 2500);
}

// ---- cubes by category
const toc = $('#toc'), list = $('#cubes'), cards = [];
for (const cat of CATEGORIES) {
  const defs = CUBES.filter(d => d.category === cat.key);
  if (!defs.length) continue;
  const sec = el('section', { class: 'cat', id: 'cat-' + cat.key, style: `--hue:${cat.hue}` }, el('h2', {}, cat.name));
  const links = el('ul');
  toc.append(el('details', { open: '' }, el('summary', { style: `--hue:${cat.hue}` }, cat.name), links));
  for (const def of defs) {
    const v = (def.variants || [])[0] || {}, c = newCube(def.type, { params: v.params, knobs: Array.isArray(v.knobs) ? v.knobs : undefined, ...(v.size || {}) });
    const json = exampleFor(def.type), id = def.type.replace('/', '-');
    const tryBtn = el('button', { class: 'try' }, '▶ Try it'), copyBtn = el('button', {}, 'Copy');
    const canvas = el('canvas'), cubePic = el('canvas', { class: 'cubepic' });
    const card = el('article', { class: 'cube', id },
      el('header', {}, el('img', { src: symbolImage(symbolOf(def, c), hsl(cat.hue, 70, 72)).src, alt: '' }),
        el('h3', {}, def.name), el('code', {}, def.type)),
      el('div', { class: 'about' },
        el('div', {}, el('p', {}, def.help),
          def.variants && def.variants.length > 1 ? el('p', { class: 'variants' }, 'Variants: ' + def.variants.map(x => x.name).join(', ')) : null,
          def.toggle ? el('p', { class: 'variants' }, 'On/off: ' + def.toggle) : null),
        el('figure', {}, cubePic, el('figcaption', {}, 'the cube, with what goes in and comes out'))),
      el('h4', {}, 'Example'),
      el('div', { class: 'stage' }, canvas),
      el('div', { class: 'actions' }, tryBtn, copyBtn, el('span', { class: 'hint' }, 'Try it runs the example here with the engine on (if your browser blocks sound, press the pulsing ENGINE); the keys A to ; play notes (W E T Y U O P are the black keys), Z and X change octave. Copy puts it on the clipboard for the app.')));
    tryBtn.onclick = () => tryIt(card, json);
    copyBtn.onclick = () => copy(json, copyBtn);
    card.search = [def.name, def.type, cat.name, def.help, ...(def.synonyms || []), ...(def.variants || []).map(x => x.name)].join(' ').toLowerCase();
    sec.append(card); cards.push({ card, canvas, json, sec, cube: c, cubePic });
    links.append(el('li', {}, el('a', { href: '#' + id }, def.name)));
  }
  list.append(sec);
}

// pictures as they scroll into view
const seen = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { const k = cards.find(x => x.canvas === e.target); if (k && !k.drawn) { k.drawn = true; diagram(k.cubePic, k.cube); picture(k.canvas, k.json); } seen.unobserve(e.target); }
}, { rootMargin: '300px' });
for (const k of cards) seen.observe(k.canvas);

$('#find').addEventListener('input', ev => {
  const q = ev.target.value.trim().toLowerCase();
  for (const k of cards) k.card.hidden = !!q && !q.split(/\s+/).every(w => k.card.search.includes(w));
  for (const sec of list.querySelectorAll('.cat')) sec.hidden = ![...sec.querySelectorAll('.cube')].some(x => !x.hidden);
});
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
window.helpReady = true;
