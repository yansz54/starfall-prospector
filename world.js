// STARFALL PROSPECTOR — world.js
// Builds the sector from the seed: three star systems, twelve planets on fixed orbits,
// asteroid belts, three stations and eight hidden discoveries. Every position is a pure
// function of the seed, so the map never moves between loads.

import { SYSTEMS, PLANETS, DISCOVERIES, ORE_KEYS } from './config.js';
import { mulberry32, range, intRange, pick } from './random.js';

export function generateSector(seed) {
  const rng = mulberry32(seed);
  const systems = SYSTEMS.map((s) => ({ ...s }));
  const planets = PLANETS.map((p, i) => {
    // Fixed orbit angles (golden-angle spread) so the map reads the same every load.
    const angle = (i * 2.39996) % (Math.PI * 2);
    const sys = systems.find((s) => s.id === p.system);
    const x = sys.cx + Math.cos(angle) * p.orbit;
    const y = sys.cy + Math.sin(angle) * p.orbit * 0.72;
    const prng = mulberry32(seed + i * 7919);
    return {
      ...p, x, y, angle,
      surveyed: false,
      // Surface features: crater/band seeds, drawn by the renderer.
      features: Array.from({ length: 9 }, () => ({
        a: prng() * Math.PI * 2, r: 0.25 + prng() * 0.6, s: 0.05 + prng() * 0.12,
      })),
      // Each planet's ore mix with a richness weight.
      yield: p.ores.map((ore) => ({ ore, weight: 1 + prng() * p.richness })),
    };
  });

  // Stations sit at fixed offsets from their system centres.
  const stations = systems.map((sys) => ({
    name: sys.station.name,
    system: sys.id,
    x: sys.cx + sys.station.dx,
    y: sys.cy + sys.station.dy,
    fuelPrice: sys.station.fuelPrice,
    priceMul: { ...sys.station.priceMul },
  }));

  // Asteroid belts: one ring per system, plus a scattered field between systems.
  const asteroids = [];
  for (const sys of systems) {
    const beltR = 640 + rng() * 60;
    for (let i = 0; i < 26; i++) {
      const a = rng() * Math.PI * 2;
      const r = beltR + range(rng, -70, 70);
      asteroids.push(makeAsteroid(rng, sys.cx + Math.cos(a) * r, sys.cy + Math.sin(a) * r * 0.72, sys.id));
    }
  }
  for (let i = 0; i < 18; i++) {
    asteroids.push(makeAsteroid(rng, range(rng, -1800, 2200), range(rng, -1400, 1600), 'drift'));
  }

  // Eight discoveries, tucked away from the lanes: near planets, in belts, in the dark.
  const discoverySpots = [
    { near: 'Tarn', dx: 420, dy: 260 }, { near: "Kestrel's Maw", dx: -380, dy: 300 },
    { near: 'Gloam', dx: 300, dy: -340 }, { near: 'Hoarfrost', dx: -320, dy: -280 },
    { near: 'Ember', dx: 380, dy: -260 }, { near: 'Nadir', dx: -300, dy: 320 },
    { near: 'Vigil', dx: 340, dy: 280 }, { near: 'Wisp', dx: -260, dy: -300 },
  ];
  const discoveries = DISCOVERIES.map((d, i) => {
    const spot = discoverySpots[i];
    const planet = planets.find((p) => p.name === spot.near);
    return {
      ...d, x: planet.x + spot.dx, y: planet.y + spot.dy,
      found: false, revealed: false,
    };
  });

  // Two starfield layers for parallax, plus nebula blobs.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: range(rng, -3200, 3600), y: range(rng, -2200, 2600), r: range(rng, 0.5, 1.8), tw: rng() * Math.PI * 2, layer: i % 2 });
  }
  const nebulae = [];
  const nebColors = ['#1e3a8a', '#7c2d12', '#4c1d95', '#134e4a'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({ x: range(rng, -2800, 3200), y: range(rng, -1800, 2200), r: range(rng, 380, 900), color: pick(rng, nebColors) });
  }

  return { seed, systems, planets, stations, asteroids, discoveries, stars, nebulae };
}

function makeAsteroid(rng, x, y, belt) {
  const ore = pick(rng, ORE_KEYS);
  // Richer belts carry more of the good stuff; the Pale carries Voidglass.
  const oreBias = belt === 'pale' && rng() < 0.35 ? 'VOIDGLASS' : ore;
  const verts = [];
  const n = intRange(rng, 6, 9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push({ a, r: range(rng, 0.7, 1.15) });
  }
  return {
    x, y, belt, ore: oreBias,
    amount: intRange(rng, 4, 12),
    radius: range(rng, 14, 30),
    verts, rot: rng() * Math.PI * 2, spin: range(rng, -0.2, 0.2),
  };
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The nearest planet to a point, or null beyond maxDist.
export function nearestPlanet(world, x, y, maxDist) {
  let best = null; let bd = maxDist;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y) - p.size;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// The nearest station to a point, or null beyond maxDist.
export function nearestStation(world, x, y, maxDist) {
  let best = null; let bd = maxDist;
  for (const s of world.stations) {
    const d = dist(x, y, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// The nearest minable asteroid to a point, or null beyond maxDist.
export function nearestAsteroid(world, x, y, maxDist) {
  let best = null; let bd = maxDist;
  for (const a of world.asteroids) {
    if (a.amount <= 0) continue;
    const d = dist(x, y, a.x, a.y) - a.radius;
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}
