// Where projects live: browser local storage (autosave + named projects) and JSON files.
const AUTOSAVE = 'cubegrid:autosave', PROJECTS = 'cubegrid:projects', PREFS = 'cubegrid:prefs';

const read = (key, dflt) => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; } catch { return dflt; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };

export const loadAutosave = () => read(AUTOSAVE, null);
export const autosave = json => write(AUTOSAVE, json);

export const listProjects = () => Object.entries(read(PROJECTS, {})).map(([name, p]) => ({ name, saved: p.saved, cubes: (p.json.cubes || []).length }))
  .sort((a, b) => b.saved - a.saved);
export const loadProject = name => (read(PROJECTS, {})[name] || {}).json || null;
export function saveProject(name, json) { const all = read(PROJECTS, {}); all[name] = { saved: Date.now(), json }; return write(PROJECTS, all); }
export function deleteProject(name) { const all = read(PROJECTS, {}); delete all[name]; write(PROJECTS, all); }

export const prefs = () => read(PREFS, {});
export const setPref = (k, v) => { const p = prefs(); p[k] = v; write(PREFS, p); };

export function exportFile(json) {
  const blob = new Blob([JSON.stringify(json, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (json.name || 'untitled').replace(/[^\w\- ]+/g, '_') + '.cubegrid.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => {
      try { resolve(JSON.parse(await input.files[0].text())); } catch (e) { reject(e); }
    };
    input.click();
  });
}

export async function listExamples() {
  try { return await (await fetch('examples/index.json')).json(); } catch { return []; }
}
export async function loadExample(file) { return (await fetch('examples/' + file)).json(); }
