// The help page: concepts, then every cube by category with its description, ports, a picture of its example
// patch and a live, editable copy of it (one at a time: the app embedded in a frame). Copy puts the example on the
// clipboard for ⌘V in the app.
import { CUBES } from '../cubes/index.js';
import { CATEGORIES } from '../cubes/categories.js';
import { SIGNALS, signature } from '../cubes/lib.js';
import { newCube, portsOf } from '../model/cube.js';
import { Project, computeEdges, resolveTypes } from '../model/project.js';
import { exampleFor } from '../model/examples.js';
import { View } from './view.js';
import { hsl, symbolImage, symbolOf } from './draw.js';

const $ = q => document.querySelector(q);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v);
  e.append(...kids.flat().filter(k => k != null));
  return e;
};

// ---- signals table
$('#signals').append(el('tr', {}, el('th', {}, 'type'), el('th', {}, 'letter'), el('th', {}, 'meaning')),
  ...Object.entries(SIGNALS).filter(([k]) => k !== 'any').map(([k, s]) => el('tr', {},
    el('td', {}, el('i', { style: `background:${hsl(s.hue, 85, 62)}` }), s.name), el('td', {}, s.letter), el('td', {}, s.help))));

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

// ---- the one live example
let live = null;                                                    // {card, frame}
function tryIt(card, json) {
  if (live && live.card === card) return;
  if (live) { live.frame.remove(); live.card.classList.remove('live'); }
  const frame = el('iframe', { src: 'index.html?embed', title: 'live example' });
  const send = () => frame.contentWindow.postMessage({ t: 'cubegrid:load', json, power: true }, location.origin);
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
    const ports = portsOf(c), json = exampleFor(def.type), id = def.type.replace('/', '-');
    const portList = [];
    for (const side of ['W', 'N', 'E', 'S']) ports[side].forEach((p, i) => {
      if (!p) return;
      const t = p.type.startsWith('same:') ? 'same as ' + p.type.slice(5) : p.type, s = SIGNALS[p.type];
      portList.push(el('li', {}, el('i', { style: `background:${s && p.type !== 'any' ? hsl(s.hue, 85, 62) : '#8a93a3'}` }), `${side}${i}${p.name ? ' ' + p.name : ''}: ${t}${p.enabled === false ? ' (off by default)' : ''}`));
    });
    const tryBtn = el('button', { class: 'try' }, '▶ Try it'), copyBtn = el('button', {}, 'Copy');
    const canvas = el('canvas');
    const card = el('article', { class: 'cube', id },
      el('header', {}, el('img', { src: symbolImage(symbolOf(def, c), hsl(cat.hue, 70, 72)).src, alt: '' }),
        el('h3', {}, def.name), el('code', {}, def.type), el('code', { class: 'sig', title: 'port signature' }, signature(ports))),
      el('p', {}, def.help),
      portList.length ? el('ul', { class: 'ports' }, portList) : null,
      def.variants && def.variants.length > 1 ? el('p', { class: 'variants' }, 'Variants: ' + def.variants.map(x => x.name).join(', ')) : null,
      def.toggle ? el('p', { class: 'variants' }, 'On/off: ' + def.toggle) : null,
      el('div', { class: 'stage' }, canvas),
      el('div', { class: 'actions' }, tryBtn, copyBtn, el('span', { class: 'hint' }, 'Try it runs the example here with the engine on (if your browser blocks sound, press the pulsing ENGINE); Copy puts it on the clipboard for the app.')));
    tryBtn.onclick = () => tryIt(card, json);
    copyBtn.onclick = () => copy(json, copyBtn);
    card.search = [def.name, def.type, cat.name, def.help, ...(def.synonyms || []), ...(def.variants || []).map(x => x.name)].join(' ').toLowerCase();
    sec.append(card); cards.push({ card, canvas, json, sec });
    links.append(el('li', {}, el('a', { href: '#' + id }, def.name)));
  }
  list.append(sec);
}

// pictures as they scroll into view
const seen = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { const k = cards.find(x => x.canvas === e.target); if (k && !k.drawn) { k.drawn = true; picture(k.canvas, k.json); } seen.unobserve(e.target); }
}, { rootMargin: '300px' });
for (const k of cards) seen.observe(k.canvas);

$('#find').addEventListener('input', ev => {
  const q = ev.target.value.trim().toLowerCase();
  for (const k of cards) k.card.hidden = !!q && !q.split(/\s+/).every(w => k.card.search.includes(w));
  for (const sec of list.querySelectorAll('.cat')) sec.hidden = ![...sec.querySelectorAll('.cube')].some(x => !x.hidden);
});
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
window.helpReady = true;
