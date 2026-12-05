/*! Adapted from Bencho, Copyright (c) 2026 Lorenzo Cabra. MIT. See BENCHO-LICENSE. */
// ContextMeter.tsx. One column-major cell per unit, with a supplied capacity.
export function ownersFor(sizes, capacity) {
  if (!Number.isSafeInteger(capacity) || capacity < 0 || capacity > 200)
    throw RangeError("Meter capacity");
  const out = [];
  sizes.forEach((size, ci) => {
    for (let j = 0; j < Math.round(size) && out.length < capacity; j++)
      out.push(ci);
  });
  while (out.length < capacity) out.push(null);
  return out;
}
// Scrub.tsx. Finite event ordinal instead of a wrapping wall clock.
export function ticks(pos, last, half = 15) {
  const ticks = [];
  for (let m = Math.max(0, pos - half); m <= Math.min(pos + half, last); m++) {
    const x = m - pos;
    const f = Math.max(0, 1 - Math.pow(Math.abs(x) / half, 2));
    ticks.push({
      m,
      x: 50 + (50 * x) / half,
      scale: 0.55 + 0.45 * f,
      opacity: 0.18 + 0.82 * f,
    });
  }
  return ticks;
}
// Unchanged single-note recipes from sounds/sounds.ts.
export const recipes = {
  drift: {
    hz: 174,
    to: 155,
    ms: 250,
    gain: 0.034,
    wave: "sine",
    cut: 640,
    atk: 28,
  },
  hush: {
    hz: 330,
    to: 247,
    ms: 88,
    gain: 0.03,
    wave: "sine",
    cut: 720,
    atk: 8,
  },
  wisp: { hz: 660, to: 720, ms: 38, gain: 0.028, wave: "sine" },
};
