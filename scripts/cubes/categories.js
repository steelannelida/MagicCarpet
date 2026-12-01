// Cube categories: library grouping and cube colour. Categories are not fixed; move cubes freely.
export const CATEGORIES = [
  { key: 'sequencing',  name: 'Sequencing',       hue: 48 },
  { key: 'time',        name: 'Time',             hue: 188 },
  { key: 'oscillators', name: 'Oscillators',      hue: 28 },
  { key: 'shapers',     name: 'Shapers',          hue: 345 },
  { key: 'filters',     name: 'Filters',          hue: 135 },
  { key: 'envelopes',   name: 'Envelopes',        hue: 0 },
  { key: 'utility',     name: 'Utility',          hue: 170 },
  { key: 'notes',       name: 'Notes',            hue: 300 },
  { key: 'math',        name: 'Math',             hue: 215 },
  { key: 'routing',     name: 'Routing & mixing', hue: 265 },
  { key: 'io',          name: 'Input & output',   hue: 95 },
];
export const CATEGORY = Object.fromEntries(CATEGORIES.map(c => [c.key, c]));
