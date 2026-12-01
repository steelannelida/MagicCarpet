// Shared by the filters: cutoff smoothing/modulation and denormal flushing. DOM-free.
export const MAXFC = 0.49;
// Cutoff for sample i: knob (interpolated over the block) × 2^N octaves, clamped to [1 Hz, 0.49·sr].
export const cutoffAt = (c, i, n, N) => {
  const k = c.k0[0] + (c.k[0] - c.k0[0]) * (i / n);
  const f = k * Math.pow(2, N[i]);
  return f > MAXFC * c.sr ? MAXFC * c.sr : f < 1 ? 1 : f;   // NaN falls through to the lower clamp
};
export const moving = (c, j = 0) => Math.abs(c.k[j] - c.k0[j]) > 1e-9;
export const flush = x => (x < 1e-15 && x > -1e-15 ? 0 : x);
