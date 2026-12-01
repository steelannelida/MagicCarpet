// Keyboard: editing shortcuts, and the computer keyboard as a note keyboard (Ableton-style) when enabled.
import { defOf } from '../model/cube.js';

// Ableton layout: A row = white keys, W/E/T/Y/U/O/P = black keys, starting at C.
const NOTE_KEYS = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };

export const SHORTCUTS = [
  ['V', 'select tool'], ['B', 'paint tool (brush = selected cube or library item)'], ['E', 'erase tool'], ['T', 'tile tool'], ['H', 'pan tool'],
  ['Space+drag, middle drag, scroll', 'pan'], ['Pinch, Ctrl/⌘+scroll', 'zoom'], ['0', 'zoom to fit'],
  ['⌘Z / ⇧⌘Z', 'undo / redo'], ['⌘X ⌘C ⌘V ⌘D', 'cut, copy, paste, duplicate'], ['⌫ / Del', 'delete selection'], ['⌘A', 'select all'],
  ['Arrows', 'move selection one cell'], ['O', 'toggle selection on/off'], ['Esc', 'cancel / clear selection'],
  ['Drag knob', 'change (Shift = fine)'], ['Double-click knob', 'type an exact value (numbers, inf, note names)'], ['Alt+scroll on knob', 'step the knob'],
  ['Click input triangle', 'mute / unmute input'], ['Drag input triangle', 'input gain'], ['Double-click triangle', 'reset input'],
  ['Alt+click (paint tool)', 'pick a cube as brush'],
  ['M', 'computer keyboard plays notes'], ['A…; / W E T Y U O P', 'notes (when M is on)'], ['Z / X', 'octave down / up'], ['C / V', 'velocity down / up'],
];

export function initKeys(app) {
  const kb = app.kbd = { octave: 4, velocity: 0.8, held: new Map() };
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA'); };

  const keyboardCubes = () => [...app.project.cubes.values()].filter(c => c.type === 'io/keyboard');
  function sendNote(type, note) {
    for (const c of keyboardCubes()) app.audio.sendCmd({ op: 'event', id: c.id, data: { type, note, vel: kb.velocity } });
  }
  app.toggleKeyboard = () => {
    app.keyboard = !app.keyboard;
    if (!app.keyboard) { for (const note of kb.held.values()) sendNote('off', note); kb.held.clear(); }
    app.emit('tool');
  };

  app.actions = {
    undo: () => app.undo(), redo: () => app.redo(),
    copy: () => { app.clipboard = app.copySelection(); app.emit('clipboard'); try { navigator.clipboard.writeText(JSON.stringify({ cubegridClip: app.clipboard })); } catch {} },
    cut: () => { app.actions.copy(); app.actions.delete('cut'); },
    paste: () => app.startPlacing(app.clipboard),
    duplicate: () => app.startPlacing(app.copySelection()),
    delete: (label = 'delete') => {
      if (!app.selection.size) return;
      const cmds = [...app.selection].map(id => ({ op: 'remove', id }));
      app.exec(`${label} ${cmds.length > 1 ? cmds.length + ' cubes' : defOf(app.project.cubes.get(cmds[0].id).type).name}`, { op: 'batch', cmds });
      app.selection.clear(); app.emit('select');
    },
    selectAll: () => { app.selection = new Set(app.project.cubes.keys()); app.emit('select'); },
    toggleOn: () => {
      if (!app.selection.size) return;
      const cubes = [...app.selection].map(id => app.project.cubes.get(id)), value = !cubes.every(c => c.on);
      app.exec(`${value ? 'on' : 'off'}: ${cubes.length} cube${cubes.length > 1 ? 's' : ''}`, { op: 'batch', cmds: cubes.map(c => ({ op: 'setOn', id: c.id, value })) });
    },
    nudge: (dx, dy) => {
      if (!app.selection.size) return;
      const cubes = [...app.selection].map(id => app.project.cubes.get(id));
      if (!app.fits(cubes.map(c => ({ ...c, x: c.x + dx, y: c.y + dy })), app.selection)) return;
      app.exec('nudge', { op: 'batch', cmds: cubes.map(c => ({ op: 'move', id: c.id, x: c.x + dx, y: c.y + dy })) });
    },
    zoomFit: () => app.fit(),
    zoom: f => app.view.zoomAt(app.view.W / 2, app.view.H / 2, f),
  };

  window.addEventListener('keydown', ev => {
    if (typing()) return;
    const mod = ev.metaKey || ev.ctrlKey, a = app.actions;
    // computer keyboard notes take priority over single-key shortcuts while enabled
    if (app.keyboard && !mod) {
      if (ev.code in NOTE_KEYS) {
        if (!ev.repeat && !kb.held.has(ev.code)) { const note = 12 * (kb.octave + 1) + NOTE_KEYS[ev.code]; kb.held.set(ev.code, note); sendNote('on', note); }
        ev.preventDefault(); return;
      }
      if (ev.code === 'KeyZ') { kb.octave = Math.max(0, kb.octave - 1); app.emit('tool'); return; }
      if (ev.code === 'KeyX') { kb.octave = Math.min(8, kb.octave + 1); app.emit('tool'); return; }
      if (ev.code === 'KeyC') { kb.velocity = Math.max(0.05, +(kb.velocity - 0.1).toFixed(2)); app.emit('tool'); return; }
      if (ev.code === 'KeyV') { kb.velocity = Math.min(1, +(kb.velocity + 0.1).toFixed(2)); app.emit('tool'); return; }
    }
    const k = ev.key.toLowerCase();
    if (mod) {
      if (k === 'z' && ev.shiftKey || k === 'y') a.redo();
      else if (k === 'z') a.undo();
      else if (k === 'c') a.copy();
      else if (k === 'x') a.cut();
      else if (k === 'v') a.paste();
      else if (k === 'd') a.duplicate();
      else if (k === 'a') a.selectAll();
      else if (k === 's') app.menu && app.menu.save();
      else return;
      ev.preventDefault(); return;
    }
    switch (ev.key) {
      case 'Escape': app.placing = null; app.overlay = null; app.selection.clear(); app.emit('select'); break;
      case 'Delete': case 'Backspace': a.delete(); break;
      case 'ArrowLeft': a.nudge(-1, 0); break; case 'ArrowRight': a.nudge(1, 0); break;
      case 'ArrowUp': a.nudge(0, -1); break; case 'ArrowDown': a.nudge(0, 1); break;
      case '0': a.zoomFit(); break;
      case '=': case '+': a.zoom(1.25); break; case '-': a.zoom(0.8); break;
      default:
        if (k === 'v') app.setTool('select');
        else if (k === 'b') { if (app.selection.size === 1) { const c = app.project.cubes.get([...app.selection][0]); app.setBrush({ cube: JSON.parse(JSON.stringify(c)), name: defOf(c.type).name }); } app.setTool('paint'); }
        else if (k === 'e') app.setTool('erase');
        else if (k === 't') app.setTool('tile');
        else if (k === 'h') app.setTool('pan');
        else if (k === 'o') a.toggleOn();
        else if (k === 'm') app.toggleKeyboard();
        else return;
    }
    ev.preventDefault();
  });
  window.addEventListener('keyup', ev => {
    if (kb.held.has(ev.code)) { sendNote('off', kb.held.get(ev.code)); kb.held.delete(ev.code); }
  });
}
