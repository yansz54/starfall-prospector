// STARFALL PROSPECTOR — random.js
// One seeded generator for the whole game, so the sector, the screenshots and every
// run are the same every time the page loads with the same seed. No Math.random in
// world generation: a screenshot taken today matches a screenshot taken tomorrow.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A value in [min, max) from a generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] from a generator.
export function intRange(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

// Pick one item from an array.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A stable hash of a short string, for per-planet feature seeds.
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
