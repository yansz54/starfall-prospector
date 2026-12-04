// STARFALL PROSPECTOR — economy.js
// The money loop: mine ore, haul it to the station that pays best, buy fuel and
// upgrades, take contracts. Prices differ per station, so the same cargo is worth
// more in Vermilion than at home — a route is a profit decision, not a commute.

import { ORES, CONTRACTS, UPGRADES } from './config.js';
import { cargoCount, addCargo, applyUpgrade } from './ship.js';
import { dist } from './world.js';

// What one unit of ore sells for at a station.
export function sellPrice(station, ore) {
  return Math.round(ORES[ore].basePrice * (station.priceMul[ore] ?? 1));
}

// Sell everything in the hold at a station. Returns credits earned.
export function sellCargo(ship, station) {
  let earned = 0; let sold = 0;
  for (const ore of Object.keys(ship.cargo)) {
    const qty = ship.cargo[ore];
    earned += qty * sellPrice(station, ore);
    sold += qty;
  }
  ship.cargo = {};
  ship.credits += earned;
  return { earned, sold };
}

// Buy fuel by the unit at a station's price.
export function buyFuel(ship, station, units) {
  const room = Math.floor(ship.fuelMax - ship.fuel);
  const want = Math.min(units, room);
  const afford = Math.floor(ship.credits / station.fuelPrice);
  const take = Math.min(want, afford);
  const cost = take * station.fuelPrice;
  ship.fuel += take;
  ship.credits -= cost;
  return { bought: take, cost };
}

// Buy the next tier of an upgrade. Returns false when maxed or too poor.
export function buyUpgrade(ship, def) {
  const tier = ship.upgrades[def.id] || 0;
  if (tier >= 2) return { ok: false, reason: 'MAX' };
  const cost = def.costs[tier];
  if (ship.credits < cost) return { ok: false, reason: 'CREDITS' };
  ship.credits -= cost;
  applyUpgrade(ship, def, tier + 1);
  return { ok: true, tier: tier + 1, cost };
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id);
}

// Mine an asteroid: hold E near a rock, ore trickles into the hold.
export function mineAsteroid(ship, asteroid, dt) {
  if (!asteroid || asteroid.amount <= 0) return 0;
  const rate = ship.stats.mineRate;
  const want = rate * dt;
  const got = addCargo(ship, asteroid.ore, want);
  asteroid.amount -= got;
  return got;
}

// Survey a planet: hold E in orbit, the survey bar fills, then the planet is charted.
// Surveying pays credits and counts toward the 12-planet goal.
export function surveyPlanet(ship, planet, dt, onDone) {
  if (!planet || planet.surveyed) return 0;
  ship.surveying = { planet, progress: (ship.surveying?.planet === planet ? ship.surveying.progress : 0) + dt / 3 };
  if (ship.surveying.progress >= 1) {
    planet.surveyed = true;
    ship.surveying = null;
    const pay = 90 + planet.richness * 40;
    ship.credits += pay;
    onDone(planet, pay);
    return pay;
  }
  return 0;
}

// Contracts: accept at any station board, complete by doing the thing, get paid.
export function createContractState() {
  return CONTRACTS.map((c) => ({ ...c, status: 'open', acceptedSol: null, progress: 0 }));
}

export function acceptContract(state, id, sol) {
  const c = state.find((x) => x.id === id);
  if (!c || c.status !== 'open') return false;
  c.status = 'active';
  c.acceptedSol = sol;
  return true;
}

// Check a contract's completion. Returns the contract when it just completed.
export function checkContract(state, c, ship, world, sol, onComplete) {
  if (c.status !== 'active') return null;
  // Expired: a missed deadline voids the contract.
  if (sol - c.acceptedSol > c.deadline) {
    c.status = 'failed';
    return null;
  }
  let done = false;
  if (c.type === 'deliver') {
    const have = ship.cargo[c.ore] || 0;
    if (have >= c.amount) {
      const station = world.stations.find((s) => s.system === c.station);
      if (station && dist(ship.x, ship.y, station.x, station.y) < 220) {
        ship.cargo[c.ore] -= c.amount;
        done = true;
      }
    }
  } else if (c.type === 'survey') {
    const planet = world.planets.find((p) => p.name === c.planet);
    if (planet && planet.surveyed) done = true;
  } else if (c.type === 'salvage') {
    const d = world.discoveries.find((x) => x.name === c.discovery);
    if (d && d.found) done = true;
  } else if (c.type === 'courier') {
    const to = world.stations.find((s) => s.system === c.to);
    if (to && dist(ship.x, ship.y, to.x, to.y) < 220) done = true;
  }
  if (done) {
    c.status = 'done';
    ship.credits += c.reward;
    onComplete(c);
    return c;
  }
  return null;
}

// Credits per ore in the hold, at the best station — for the HUD's cargo value line.
export function cargoValue(ship, world) {
  let best = 0;
  for (const ore of Object.keys(ship.cargo)) {
    const top = Math.max(...world.stations.map((s) => sellPrice(s, ore)));
    best += ship.cargo[ore] * top;
  }
  return best;
}
