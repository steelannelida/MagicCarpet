// Minimal test framework. Tests register with test(); run.js executes them and prints RESULT: PASS/FAIL.
export const TESTS = [];
export const test = (name, fn) => TESTS.push({ name, fn });
export function assert(cond, msg = 'assertion failed') { if (!cond) throw new Error(msg); }
export function approx(a, b, tol = 1e-6, msg = '') {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg} expected ${b}, got ${a} (tol ${tol})`);
}
export function eqArr(a, b, tol = 1e-9, msg = '') {
  assert(a.length === b.length, `${msg} length ${a.length} != ${b.length}`);
  for (let i = 0; i < a.length; i++) if (!(Math.abs(a[i] - b[i]) <= tol)) throw new Error(`${msg} [${i}] expected ${b[i]}, got ${a[i]}`);
}
export const finiteAll = (arr, msg = '') => { for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) throw new Error(`${msg} non-finite at ${i}: ${arr[i]}`); };
