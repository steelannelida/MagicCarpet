// Application state and glue: every edit goes through exec()/applyLive(), which keeps the model, the history,
// the engine and the panels in step.
import { Project, computeEdges, resolveTypes, topology, FORMAT, VERSION } from '../model/project.js';
import { apply, History, isStructural } from '../model/commands.js';
import { View } from './view.js';
import { AudioHost } from './audio.js';
import * as storage from './storage.js';
import { initTools } from './tools.js';
import { initPanels } from './panels.js';
import { initKeys } from './keys.js';
import { initClips } from './clips.js';
import { initClipEditor } from './clipeditor.js';

const app = {
  project: new Project(), history: new History(), selection: new Set(),
  tool: 'select', brush: null, clipboard: null, placing: null, overlay: null, keyboard: false,
  edges: [], edgeInto: new Map(), types: new Map(), portIndex: new Map(), stats: null, cpu: 0,
  hover: null, listeners: new Set(),
};
window.cubeGrid = app;          // for debugging and UI tests
// Embedded (help page examples): no library or history, no autosave; the parent sends the project to show.
const EMBED = new URLSearchParams(location.search).has('embed');

app.on = fn => app.listeners.add(fn);
app.emit = what => { for (const fn of app.listeners) fn(what); };

// ---- model -> derived data -> engine
function rebuild() {
  const p = app.project;
  app.edges = computeEdges(p);
  app.edgeInto = new Map(app.edges.map(e => [e.to + ':' + e.inp, e]));
  app.edgeFrom = new Map(app.edges.map(e => [e.from + ':' + e.out, e]));
  app.types = resolveTypes(p, app.edges);
  const topo = topology(p, app.edges);
  app.portIndex = new Map(); let k = 0;
  for (const c of topo.cubes) { for (let i = 0; i < c.h; i++) app.portIndex.set(c.id + ':E' + i, k++); for (let j = 0; j < c.w; j++) app.portIndex.set(c.id + ':S' + j, k++); }
  app.portCount = k;
  app.stats = null;
  app.audio.sendTopology(topo);
  for (const id of [...app.selection]) if (!p.cubes.has(id)) app.selection.delete(id);
}

const flatten = cmd => (cmd.op === 'batch' ? cmd.cmds.flatMap(flatten) : [cmd]);
function sync(cmd) {
  if (isStructural(cmd)) rebuild();
  else for (const c of flatten(cmd)) app.audio.sendCmd(c);
  scheduleSave();
}

// Apply and record one undoable step.
app.exec = (label, cmd) => {
  const inv = apply(app.project, cmd);
  app.history.push(label, cmd, inv);
  sync(cmd);
  app.emit('change');
  return inv;
};
// Apply without recording (live drags); the caller records the whole gesture with app.record().
app.applyLive = cmd => { const inv = apply(app.project, cmd); sync(cmd); app.emit('live'); return inv; };
app.record = (label, cmd, inv) => { app.history.push(label, cmd, inv); app.emit('change'); scheduleSave(); };

app.undo = () => { const c = app.history.undo(app.project); if (c) { sync(c); app.emit('change'); } };
app.redo = () => { const c = app.history.redo(app.project); if (c) { sync(c); app.emit('change'); } };
app.jumpTo = index => {
  while (app.history.index > index && app.history.canUndo()) app.undo();
  while (app.history.index < index && app.history.canRedo()) app.redo();
};

// ---- projects
app.load = json => {
  app.project = Project.fromJSON(json);
  app.history.clear(); app.selection.clear(); app.placing = null;
  rebuild();
  if (json.view) Object.assign(app.view, json.view); else app.fit();
  scheduleSave();
  app.emit('load');
};
app.newProject = () => app.load({ format: FORMAT, version: VERSION, name: 'untitled', cubes: [] });
app.fit = () => { app.view.fit(app.project.bounds()); };

let saveTimer = 0;
function scheduleSave() {
  if (EMBED) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { app.project.view = { s: app.view.s, ox: app.view.ox, oy: app.view.oy }; storage.autosave(app.project.toJSON()); }, 400);
}
app.save = scheduleSave;

// ---- tools and brush
app.setTool = t => { app.tool = t; app.placing = null; app.overlay = null; app.emit('tool'); };
app.setBrush = item => { app.brush = item; app.emit('tool'); };

// ---- engine power
app.power = async on => {
  const wantInput = [...app.project.cubes.values()].some(c => c.type === 'io/audio-in');
  const ok = await app.audio.power(on, wantInput);
  if (!ok) { app.stats = null; app.cpu = 0; }
  app.emit('power');
};
app.ensureInput = () => { if (app.audio.powered) app.audio.enableInput(); };

// ---- boot
async function boot() {
  app.view = new View(document.getElementById('grid'), app);
  app.audio = new AudioHost({
    onStats: st => { if (st.pk.length === app.portCount) app.stats = st; app.cpu = st.cpu; if (st.out) for (const m of st.out) app.onEngineMessage(m); app.emit('stats'); },
    onState: s => { app.engineState = s; app.emit('power'); },
  });
  app.view.resize();
  window.addEventListener('resize', () => app.view.resize());
  initPanels(app);
  initTools(app);
  initClips(app);
  initClipEditor(app);
  initKeys(app);
  if (EMBED) {
    document.body.classList.add('embed'); app.view.resize();
    app.keyboard = true;                                         // the toolbar (and its keyboard toggle) is hidden: keys play notes
    window.addEventListener('message', ev => {
      if (ev.origin !== location.origin || !ev.data || ev.data.t !== 'cubegrid:load') return;
      app.load(ev.data.json); app.fit();
      // Start the engine right away: the click that opened the example counts as the gesture in most browsers.
      // Where it does not, the ENGINE button pulses until pressed.
      if (ev.data.power) {
        const btn = document.getElementById('power');
        app.power(true);
        setTimeout(() => { if (!app.audio.powered) btn.classList.add('nudge'); }, 600);
        app.on(w => { if (w === 'power' && app.audio.powered) btn.classList.remove('nudge'); });
      }
    });
  }
  const saved = EMBED ? null : storage.loadAutosave();
  let loaded = EMBED;
  if (EMBED) app.newProject();
  if (saved) { try { app.load(saved); loaded = true; } catch (e) { console.warn(e); } }
  if (!loaded) {
    const ex = await storage.listExamples();
    if (ex.length) app.load(await storage.loadExample(ex[0].file)); else app.newProject();
  }
  const frame = () => { app.view.render(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  app.ready = true;
  if (EMBED && window.parent !== window) window.parent.postMessage({ t: 'cubegrid:ready' }, location.origin);
}
boot();

export default app;
