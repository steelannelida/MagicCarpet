import { svg } from '../lib.js';

const SYM = { h: '<path d="M12 3V21"/><path d="M4 12H9M15 12H20" stroke-dasharray="2 2"/>', v: '<path d="M3 12H21"/><path d="M12 4V9M12 15V20" stroke-dasharray="2 2"/>', both: '<path d="M12 3V21M3 12H21"/><circle cx="12" cy="12" r="3"/>' };

// Insulator: stops empty-cell conduction on its axis; transparent on the other. Not connected to anything itself.
export default {
  type: 'routing/insulator', name: 'Insulator', category: 'routing',
  synonyms: ['blocker', 'block', 'stop', 'break', 'isolate', 'separate', 'barrier'],
  symbol: c => svg(SYM[(c && c.params && c.params.dir) || 'h']),
  help: 'Empty cells conduct signals left to right and top to bottom. An insulator stops that: horizontal (signals from the left stop here), vertical (signals from above stop here), or both. On its other axis it is transparent, like an empty cell. Off, it blocks nothing.',
  toggle: 'off = transparent, like an empty cell',
  params: [{ key: 'dir', name: 'blocks', type: 'enum', def: 'h', options: [{ value: 'h', label: 'horizontal' }, { value: 'v', label: 'vertical' }, { value: 'both', label: 'both' }] }],
  variants: [
    { name: 'Insulator |', params: { dir: 'h' }, synonyms: ['horizontal'] },
    { name: 'Insulator —', params: { dir: 'v' }, synonyms: ['vertical'] },
    { name: 'Insulator +', params: { dir: 'both' }, synonyms: ['both'] },
  ],
  ports: () => ({}),
  process() {},
  bypass() {},
};
