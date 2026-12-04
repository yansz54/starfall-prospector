// STARFALL PROSPECTOR — scan.js
// The scanner: one pulse that answers. It reveals what the eye cannot see — hidden
// discoveries, rich asteroids, a planet's true composition — and every answer lands in
// the log, so a scan changes the next move.

import { dist } from './world.js';

export function createScanner() {
  return { cooldown: 0, pulses: [], radius: 0 };
}

// Fire a scan pulse. Returns the list of things the pulse revealed this time.
export function fireScan(scanner, ship, world, onReveal) {
  if (scanner.cooldown > 0) return [];
  scanner.cooldown = 5;
  scanner.pulses.push({ x: ship.x, y: ship.y, r: 0, max: ship.stats.scanRadius, life: 1.6 });
  const found = [];
  for (const d of world.discoveries) {
    if (!d.found && !d.revealed && dist(ship.x, ship.y, d.x, d.y) <= ship.stats.scanRadius) {
      d.revealed = true;
      found.push(d);
      onReveal(`SCAN: ${d.kind} signature at ${Math.round(dist(ship.x, ship.y, d.x, d.y))}u — fly to it!`);
    }
  }
  // Rich asteroids light up too: anything with 8+ ore left.
  let rich = 0;
  for (const a of world.asteroids) {
    if (a.amount >= 8 && dist(ship.x, ship.y, a.x, a.y) <= ship.stats.scanRadius) rich++;
  }
  if (rich > 0) onReveal(`SCAN: ${rich} rich asteroid${rich > 1 ? 's' : ''} in range.`);
  if (found.length === 0 && rich === 0) onReveal('SCAN: nothing new in range. Push further out.');
  return found;
}

export function updateScanner(scanner, dt) {
  scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  for (const p of scanner.pulses) {
    p.r += (p.max / 1.6) * dt;
    p.life -= dt;
  }
  scanner.pulses = scanner.pulses.filter((p) => p.life > 0 && p.r < p.max * 1.15);
}

// Walk into a revealed discovery and press E: log it, take the reward, change the map.
export function collectDiscovery(ship, world, onCollect) {
  for (const d of world.discoveries) {
    if (!d.found && dist(ship.x, ship.y, d.x, d.y) < 90) {
      d.found = true;
      ship.credits += d.reward;
      onCollect(d);
      return d;
    }
  }
  return null;
}
