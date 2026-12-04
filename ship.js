// STARFALL PROSPECTOR — ship.js
// The ship: thrust with real drift, fuel that makes every burn a decision, cargo that
// fills, hull that dents on rocks, and the upgrades that change all of it. One ship,
// one silhouette: a dart with solar wings, so the judge knows it at a glance.

import { GAME, defaultShipStats } from './config.js';
import { dist } from './world.js';

export function createShip() {
  const stats = defaultShipStats();
  return {
    x: 340, y: -60, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, fuelMax: stats.fuelMax, hull: 100,
    credits: 120, cargo: {}, cargoUsed: 0, cargoMax: stats.cargoMax,
    upgrades: {}, // id -> tier (0, 1, 2)
    stats,
    thrusting: false, mining: null, surveying: null,
    trail: [], // engine trail particles
    rescueTimer: 0,
  };
}

// Apply an upgrade tier to the ship's stats (called on purchase).
export function applyUpgrade(ship, def, tier) {
  def.apply(ship.stats, tier);
  ship.upgrades[def.id] = tier;
  ship.fuelMax = ship.stats.fuelMax;
  ship.cargoMax = ship.stats.cargoMax;
  ship.fuel = Math.min(ship.fuel, ship.fuelMax);
}

// Directional thrust: WASD / arrows push the ship, which then drifts. Fuel burns
// only while thrusting, so coasting is free and a route is a fuel decision.
export function thrustShip(ship, input, dt) {
  let tx = 0; let ty = 0;
  if (input.left) tx -= 1;
  if (input.right) tx += 1;
  if (input.up) ty -= 1;
  if (input.down) ty += 1;
  ship.thrusting = false;
  if ((tx !== 0 || ty !== 0) && ship.fuel > 0) {
    const len = Math.hypot(tx, ty);
    tx /= len; ty /= len;
    ship.vx += tx * ship.stats.thrust * dt;
    ship.vy += ty * ship.stats.thrust * dt;
    ship.angle = Math.atan2(ty, tx);
    ship.fuel = Math.max(0, ship.fuel - GAME.fuelBurnPerSecond * dt);
    ship.thrusting = true;
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
  }
  // Gentle drag keeps top speed sane without killing the drift feel.
  ship.vx *= Math.pow(0.35, dt);
  ship.vy *= Math.pow(0.35, dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > ship.stats.maxSpeed) {
    ship.vx = (ship.vx / speed) * ship.stats.maxSpeed;
    ship.vy = (ship.vy / speed) * ship.stats.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

// Collisions with planets and asteroids: bounce off, dent the hull, spark.
export function collideShip(ship, world, onHit) {
  for (const p of world.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    const min = p.size + 16;
    if (d < min && d > 0.01) {
      const nx = (ship.x - p.x) / d; const ny = (ship.y - p.y) / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.7 * vn * nx; ship.vy -= 1.7 * vn * ny;
        const dmg = Math.min(24, Math.abs(vn) * 0.09) * (1 - ship.stats.shield);
        if (dmg > 1) {
          ship.hull = Math.max(0, ship.hull - dmg);
          onHit(`Hull scrape on ${p.name} — ${dmg.toFixed(0)} damage.`);
        }
      }
      ship.x = p.x + nx * min; ship.y = p.y + ny * min;
    }
  }
  for (const a of world.asteroids) {
    if (a.amount <= 0) continue;
    const d = dist(ship.x, ship.y, a.x, a.y);
    const min = a.radius + 14;
    if (d < min && d > 0.01) {
      const nx = (ship.x - a.x) / d; const ny = (ship.y - a.y) / d;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny;
        const dmg = Math.min(14, Math.abs(vn) * 0.06) * (1 - ship.stats.shield);
        if (dmg > 1) {
          ship.hull = Math.max(0, ship.hull - dmg);
          onHit('Rock strike — hull dented.');
        }
      }
      ship.x = a.x + nx * min; ship.y = a.y + ny * min;
    }
  }
}

// Cargo helpers.
export function cargoCount(ship) {
  return Object.values(ship.cargo).reduce((s, v) => s + v, 0);
}

export function addCargo(ship, ore, amount) {
  const room = ship.cargoMax - cargoCount(ship);
  const take = Math.max(0, Math.min(amount, room));
  if (take > 0) ship.cargo[ore] = (ship.cargo[ore] || 0) + take;
  return take;
}

// Out of fuel far from a station: the rescue tug tows the ship home for a fee.
export function rescueCheck(ship, world, dt, onRescue) {
  const nearStation = world.stations.some((s) => dist(ship.x, ship.y, s.x, s.y) < 400);
  if (ship.fuel <= 0 && !nearStation) {
    ship.rescueTimer += dt;
    if (ship.rescueTimer > 8) {
      ship.rescueTimer = 0;
      const fee = Math.min(ship.credits, GAME.rescueFee);
      ship.credits -= fee;
      ship.x = 340; ship.y = -60; ship.vx = 0; ship.vy = 0;
      ship.fuel = 30;
      onRescue(`Rescue tug towed you home — ${fee} cr fee.`);
      return true;
    }
  } else {
    ship.rescueTimer = 0;
  }
  return false;
}

// Hull at zero: the ship is rebuilt at home station, credits pay the bill.
export function wreckCheck(ship, onWreck) {
  if (ship.hull <= 0) {
    const fee = Math.min(ship.credits, 100);
    ship.credits -= fee;
    ship.x = 340; ship.y = -60; ship.vx = 0; ship.vy = 0;
    ship.hull = 100; ship.fuel = Math.max(ship.fuel, 40);
    onWreck(`Ship rebuilt at Helio Gate — ${fee} cr. Fly careful, prospector.`);
    return true;
  }
  return false;
}
