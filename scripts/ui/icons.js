// Toolbar icons: 24×24 stroke paths (stroke = currentColor, set in CSS).
const P = {
  select: '<path d="M6 3l12 9-5.5 1.2L15.5 20l-2.6 1.2-3-6.6L6 18z"/>',
  paint: '<path d="M19 3l2 2-8.5 8.5-2-2z"/><path d="M10.5 11.5c-2.5 0-4 1.6-4 3.6 0 1.6-.8 2.9-3.5 3.9 3.8 1.8 9.5 1.2 9.5-3.5"/>',
  erase: '<path d="M14.5 4l6 6-9 9h-5l-3.5-3.5z"/><path d="M8.5 10l6 6"/><path d="M11.5 19H21"/>',
  tile: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1" stroke-dasharray="2 2"/>',
  pan: '<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  wire: '<path d="M3 6h7a2 2 0 012 2v8a2 2 0 002 2h7"/><circle cx="3" cy="6" r="1.2"/><circle cx="21" cy="18" r="1.2"/>',
  insert: '<rect x="3.5" y="4" width="5" height="16" rx="1"/><rect x="15.5" y="4" width="5" height="16" rx="1"/><path d="M12 8v8M10 10l2-2 2 2M10 14l2 2 2-2" stroke-dasharray="0"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 17v3h16v-3"/>',
  new: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M12 11v6M9 14h6"/>',
  open: '<path d="M3 6.5V19h15l3-8H7l-4 8"/><path d="M3 6.5V5h6l2 2h7v4"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3"/><rect x="8" y="13" width="8" height="8"/>',
  cut: '<circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/><path d="M8.6 15.3L18 3M15.4 15.3L6 3"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 5.5V4.5a1 1 0 00-1-1h-10a1 1 0 00-1 1v10a1 1 0 001 1h1"/>',
  paste: '<path d="M9 4H6a1 1 0 00-1 1v15a1 1 0 001 1h12a1 1 0 001-1V5a1 1 0 00-1-1h-3"/><rect x="9" y="2.5" width="6" height="3.5" rx="1"/><path d="M9 11h6M9 15h4"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  keys: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10"/>',
};

export function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;
  return t.content.firstChild;
}
