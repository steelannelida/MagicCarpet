import { svg, same } from '../lib.js';

const ROUTES = [['we', 'M2 12H22'], ['ws', 'M2 12H12V22'], ['ne', 'M12 2V12H22'], ['ns', 'M12 2V22']];
const P = (we, ws, ne, ns) => ({ we, ws, ne, ns });
const outType = (a, b, wa, na) => (a ? same(wa) : b ? same(na) : null);

export default {
  type: 'routing/through', name: 'Routing', category: 'routing',
  synonyms: ['wire', 'turn', 'corner', 'cross', 'split', 'merge', 'junction', 'connect', 'route', 'sum'],
  symbol: c => {
    const p = (c && c.params) || {};
    const d = ROUTES.filter(([k]) => p[k] !== undefined ? p[k] : k === 'we').map(([, path]) => `<path d="${path}"/>`).join('');
    return svg(d || '<circle cx="12" cy="12" r="2"/>');
  },
  mirrorSymbol: true,                                  // its routes are geometry: mirror them on a transposed cube
  help: 'Routes signals through the cube: pick which of W and N go to E and S (turns, splits, merges, crossings). Several routes into one output are summed. Straight runs need no cube: empty cells conduct. Off breaks every connection (outputs are 0).',
  toggle: 'off = all outputs 0',
  ports: c => ({
    W: ['any'], N: ['any'],
    E: [outType(c.params.we, c.params.ne, 'W0', 'N0') || 'level'],
    S: [outType(c.params.ws, c.params.ns, 'W0', 'N0') || 'level'],
  }),
  params: [
    { key: 'we', name: 'W → E', type: 'bool', def: true },
    { key: 'ws', name: 'W → S', type: 'bool', def: false },
    { key: 'ne', name: 'N → E', type: 'bool', def: false },
    { key: 'ns', name: 'N → S', type: 'bool', def: false },
  ],
  variants: [
    { name: 'Turn → ↓', params: P(0, 1, 0, 0), synonyms: ['turn', 'corner'] },
    { name: 'Turn ↓ →', params: P(0, 0, 1, 0), synonyms: ['turn', 'corner'] },
    { name: 'Corners', params: P(0, 1, 1, 0), synonyms: ['swap', 'two turns'] },
    { name: 'Split W', params: P(1, 1, 0, 0), synonyms: ['fork', 'branch'] },
    { name: 'Split N', params: P(0, 0, 1, 1), synonyms: ['fork', 'branch'] },
    { name: 'Merge →', params: P(1, 0, 1, 0), synonyms: ['sum', 'join', 'mix'] },
    { name: 'Merge ↓', params: P(0, 1, 0, 1), synonyms: ['sum', 'join', 'mix'] },
    { name: 'Merge → ↓', params: P(1, 1, 1, 1), synonyms: ['sum', 'join', 'mix', 'junction'] },
  ].map(v => ({ ...v, params: Object.fromEntries(Object.entries(v.params).map(([k, x]) => [k, !!x])) })),
  process(c, n) {
    const { we, ws, ne, ns } = c.params, W = c.W[0], N = c.N[0], E = c.E[0], S = c.S[0];
    for (let i = 0; i < n; i++) {
      E[i] = (we ? W[i] : 0) + (ne ? N[i] : 0);
      S[i] = (ws ? W[i] : 0) + (ns ? N[i] : 0);
    }
  },
  bypass(c, n) { c.E[0].fill(0, 0, n); c.S[0].fill(0, 0, n); },
};
