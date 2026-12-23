// Keyboard: editing shortcuts, and the computer keyboard as a note keyboard (Ableton-style) when enabled.
import { defOf, knobsOf } from '../model/cube.js';
import { LOD } from './view.js';

// Ableton layout: A row = white keys, W/E/T/Y/U/O/P = black keys, starting at C.
const NOTE_KEYS = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };

export const SHORTCUTS = [
  ['V', 'select tool'], ['B', 'paint tool (brush = selected cube or library item)'], ['E', 'erase tool'], ['T', 'tile tool'], ['W', 'wire tool'], ['I', 'insert tool'], ['H', 'pan tool'],
  ['Space+drag, middle drag, scroll', 'pan'], ['Pinch, Ctrl/⌘+scroll', 'zoom'], ['0', 'zoom to fit'],
  ['⌘Z / ⇧⌘Z', 'undo / redo'], ['⌘X ⌘C ⌘V ⌘D', 'cut, copy, paste, duplicate'], ['⌫ / Del', 'delete selection'], ['⌘A', 'select all'], ['⌘E / ⌘J', 'split the clip at the cursor / join selected clips'],
  ['Arrows', 'move the selection one cell, or the cursor when nothing is selected'], ['O', 'toggle selection on/off'], ['⇧T', 'transpose the selection (rows become columns, W↔N, E↔S)'], ['Esc', 'cancel; back to the select tool; clear selection'],
  ['Drag knob', 'change (Shift = fine)'], ['Double-click knob', 'back to the default value'], ['⌘+double-click knob, Enter', 'type an exact value (numbers, inf, note names)'], ['Alt+scroll on knob', 'step the knob'], ['Drag a staff', 'pitch (all selected notes together)'], ['⌘+drag a staff sideways', 'note offset'],
  ['Click input triangle', 'mute / unmute input'], ['Drag input triangle', 'input gain'], ['Double-click triangle', 'reset input'],
  ['Alt+drag a selected cube', 'copy the selection'], ['Alt+click (paint tool)', 'pick a cube as brush'],
  ['M', 'computer keyboard plays notes'], ['A…; / W E T Y U O P', 'notes (when M is on)'], ['Z / X', 'octave down / up'], ['C / V', 'velocity down / up'],
];

export function initKeys(app) {
  const kb = app.kbd = { octave: 4, velocity: 0.8, held: new Map() };
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA'); };
  const ownKeys = () => { const a = document.activeElement; return a && a.hasAttribute && a.hasAttribute('data-own-keys'); };   // e.g. the clip editor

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
    // Paste at the cursor when it fits there; otherwise the clipboard follows the pointer as a ghost.
    paste: () => {
      const clip = app.clipboard;
      if (!clip) return;
      if (app.cursor && app.place(clip, app.cursor, 'paste')) { app.emit('select'); return; }
      app.startPlacing(clip);
    },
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
      const pl = app.placement(cubes.map(c => ({ ...c, x: c.x + dx, y: c.y + dy })), app.selection);
      if (!pl.ok) return;
      app.exec('nudge', { op: 'batch', cmds: [...pl.replace.map(id => ({ op: 'remove', id })), ...cubes.map(c => ({ op: 'move', id: c.id, x: c.x + dx, y: c.y + dy }))] });
    },
    // Mirror the selection across the diagonal through its top-left corner: rows become columns and every
    // cube swaps W<->N and E<->S (one undo step; wires in the way give way).
    transpose: () => {
      const ids = app.selection, b = app.project.bounds(ids);
      if (!b) return;
      const moved = [...ids].map(id => { const c = app.project.cubes.get(id); return { ...c, x: b.x + (c.y - b.y), y: b.y + (c.x - b.x), w: c.h, h: c.w }; });
      const pl = app.placement(moved, ids);
      if (!pl.ok) { app.toast('no room to transpose here'); return; }
      app.exec(`transpose ${ids.size > 1 ? ids.size + ' cubes' : defOf(app.project.cubes.get([...ids][0]).type).name}`,
        { op: 'batch', cmds: [...pl.replace.map(id => ({ op: 'remove', id })), { op: 'transpose', ids: [...ids], x: b.x, y: b.y }] });
    },
    zoomFit: () => app.fit(),
    zoom: f => app.view.zoomAt(app.view.W / 2, app.view.H / 2, f),
  };

  // Arrows nudge the selection (the cursor moves with it), or move the cursor when nothing is selected.
  function arrow(dx, dy) {
    const c = app.cursor || { x: 0, y: 0 };
    if (app.selection.size) { const before = app.history.index; a().nudge(dx, dy); if (app.history.index === before) return; }
    app.setCursor(c.x + dx, c.y + dy);
  }
  const a = () => app.actions;
  // ⌘V: cubes copied in any Cube Grid tab arrive as {cubegridClip} text on the system clipboard; otherwise the
  // internal clipboard is pasted (also when the browser sends no paste event).
  let pendingPaste = 0;
  window.addEventListener('paste', ev => {
    if (typing()) return;
    clearTimeout(pendingPaste);
    try { const o = JSON.parse(ev.clipboardData.getData('text/plain')); if (o && o.cubegridClip && o.cubegridClip.cubes) { app.clipboard = o.cubegridClip; app.emit('clipboard'); } } catch {}
    ev.preventDefault();
    app.actions.paste();
  });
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
    if (ownKeys() && !mod) return;
    const k = ev.key.toLowerCase();
    if (mod) {
      if (k === 'z' && ev.shiftKey || k === 'y') a.redo();
      else if (k === 'z') a.undo();
      else if (k === 'c') a.copy();
      else if (k === 'x') a.cut();
      else if (k === 'v') { pendingPaste = setTimeout(() => a.paste(), 120); return; }   // the paste event below usually comes first
      else if (k === 'd') a.duplicate();
      else if (k === 'a') a.selectAll();
      else if (k === 'e') app.splitClip();
      else if (k === 'j') app.joinClips();
      else if (k === 's') app.menu && app.menu.save();
      else return;
      ev.preventDefault(); return;
    }
    switch (ev.key) {
      case 'Escape':                        // cancel placing, then leave the tool, then drop the selection (the cursor stays)
        if (app.placing) { app.placing = null; app.overlay = null; app.emit('tool'); }
        else if (app.tool !== 'select') app.setTool('select');
        else { app.selection.clear(); app.emit('select'); }
        break;
      case 'Delete': case 'Backspace': a.delete(); break;
      case 'Enter': {                       // type a value for the selected cube's first knob
        const c = app.selection.size === 1 && app.project.cubes.get([...app.selection][0]);
        const i = c ? knobsOf(c).findIndex(k => k.ui !== 'none') : -1;
        if (i < 0 || app.view.s < LOD.full) return;
        app.editKnob(c, i); break;
      }
      case 'ArrowLeft': arrow(-1, 0); break; case 'ArrowRight': arrow(1, 0); break;
      case 'ArrowUp': arrow(0, -1); break; case 'ArrowDown': arrow(0, 1); break;
      case '0': a.zoomFit(); break;
      case '=': case '+': a.zoom(1.25); break; case '-': a.zoom(0.8); break;
      default:
        if (k === 't' && ev.shiftKey) a.transpose();
        else if (k === 'v') app.setTool('select');
        else if (k === 'b') { if (app.selection.size === 1) { const c = app.project.cubes.get([...app.selection][0]); app.setBrush({ cube: JSON.parse(JSON.stringify(c)), name: defOf(c.type).name }); } app.setTool('paint'); }
        else if (k === 'e') app.setTool('erase');
        else if (k === 't') app.setTool('tile');
        else if (k === 'w') app.setTool('wire');
        else if (k === 'i') app.setTool('insert');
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
