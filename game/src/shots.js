// STARFALL PROSPECTOR — shots.js
// Scripted screenshot states, the same pattern the kit's starter uses: a ?shot=
// query fast-forwards the real game to a rich, deterministic moment, and the
// renderer draws it with the game's own code. No compositing, no borrowed pixels —
// the screenshots are the game itself, mid-flight.
//
//   ?shot=cover      busiest moment: mining beam on an Aurum rock by the ringed
//                    giant, scan pulse out, log full, contracts live, minimap busy
//   ?shot=map        the star map open: 3 systems, 12 planets, routes, legend
//   ?shot=trade      docked at Vermilion Exchange: trade, fuel, upgrades, board
//   ?shot=discovery  the Ancient Beacon found: scan rings, gold banner, reward

import { logEntry } from './log.js';

function setLog(game, lines) {
  game.log.entries = [];
  lines.forEach(([sol, text, kind]) => logEntry(game.log, sol, text, kind));
}

export function applyShot(game, name) {
  const { ship, world } = game;
  game.state = 'play';
  game.shotFrozen = true;
  if (name === 'cover') {
    // Ship in the Helio cluster, where the real map is densest: the home star,
    // ringed Kestrel left, Tarn right, Helio Gate Station centre, belt rocks
    // all around. Mining a Cryonite rock, scan pulse out, log full.
    // Framing (33,100) keeps the station label clear of the contracts panel
    // and the beacon/derelict clear of the log panel and minimap.
    const rock = world.asteroids.find((a) => a.ore === 'CRYONITE' && a.amount >= 8)
      || world.asteroids[10];
    ship.x = 33; ship.y = 100;
    ship.vx = 40; ship.vy = -25; ship.angle = -0.6;
    ship.thrusting = true;
    ship.fuel = 62; ship.hull = 88;
    ship.credits = 4280;
    ship.cargo = { FERRITE: 6, CRYONITE: 5, AURUM: 4, SILICATE: 3 };
    rock.x = ship.x + 120; rock.y = ship.y - 60; rock.amount = 9; rock.ore = 'CRYONITE';
    ship.mining = rock;
    game.scanner.pulses.push({ x: ship.x, y: ship.y, r: 260, max: 520, life: 1.1 });
    game.planetsSurveyed = 5;
    for (const n of ['Tarn', 'Kestrel', 'Ember', 'Hoarfrost', 'Mire']) {
      const p = world.planets.find((q) => q.name === n);
      if (p) p.surveyed = true;
    }
    const d = world.discoveries.find((x) => x.name === 'Ancient Beacon');
    d.revealed = true; d.x = ship.x + 380; d.y = ship.y + 260;
    const d2 = world.discoveries.find((x) => x.name === 'Derelict Freighter');
    d2.revealed = true; d2.x = ship.x - 200; d2.y = ship.y - 320;
    game.discoveriesFound = 2;
    game.medalsEarned = 2;
    game.contracts[0].status = 'active'; game.contracts[0].acceptedSol = 2;
    game.contracts[2].status = 'active'; game.contracts[2].acceptedSol = 3;
    setLog(game, [
      [3, 'ANCIENT BEACON FOUND — it marks a Voidglass field on the map.', 'discovery'],
      [3, 'SCAN: Derelict signature at 512u — fly to it!', 'info'],
      [2, 'Sold 8 Cryonite at Vermilion Exchange — 352 cr.', 'trade'],
      [2, 'Contract taken: Aurum Reserve — 5 Aurum to Vermilion, 6 sol.', 'mission'],
      [2, 'Surveyed Hoarfrost — 170 cr. Ice world, Cryonite veins.', 'info'],
      [1, 'Mined 6 Ferrite from belt rock. Hold 18/24.', 'info'],
      [1, 'Launched from Helio Gate Station. Fuel 100. Good hunting.', 'info'],
    ]);
    game.banner = { text: 'DISCOVERY: ANCIENT BEACON  +500 cr', kind: 'discovery', life: 10 };
    game.prompt = 'Hold E to mine the Cryonite rock — F to scan — M for star map';
    game.animT = 1.7;
  } else if (name === 'map') {
    ship.x = 400; ship.y = 200;
    ship.credits = 6150; ship.fuel = 74;
    game.planetsSurveyed = 7;
    for (const n of ['Tarn', 'Kestrel', 'Dross', 'Ember', 'Cinderfell', 'Hoarfrost', 'Gloam']) {
      const p = world.planets.find((q) => q.name === n);
      if (p) p.surveyed = true;
    }
    game.discoveriesFound = 3;
    game.medalsEarned = 3;
    for (const d of world.discoveries.slice(0, 4)) d.revealed = true;
    setLog(game, [
      [4, 'Surveyed Gloam — 170 cr. Crystal caves glow in the dark.', 'info'],
      [4, 'Contract done: Survey Tarn — 180 cr.', 'mission'],
    ]);
    game.state = 'map';
    game.animT = 0.5;
  } else if (name === 'trade') {
    const station = world.stations.find((s) => s.system === 'vermilion');
    ship.x = station.x + 40; ship.y = station.y - 30;
    ship.vx = 0; ship.vy = 0;
    ship.credits = 7150; ship.fuel = 41; ship.hull = 76;
    ship.cargo = { AURUM: 5, CRYONITE: 8, FERRITE: 4, VOIDGLASS: 1 };
    game.planetsSurveyed = 6;
    game.discoveriesFound = 3;
    game.medalsEarned = 3;
    game.contracts[1].status = 'active';
    game.contracts[3].status = 'done';
    game.contracts[6].status = 'active';
    setLog(game, [
      [4, 'Docked at Vermilion Exchange. Aurum pays 1.6x here.', 'trade'],
      [4, 'Contract done: Survey Tarn — 180 cr.', 'mission'],
      [3, 'Black Box recovered — its log names a rich Aurum belt.', 'discovery'],
    ]);
    game.dockedStation = station;
    game.state = 'docked';
    game.animT = 0.5;
  } else if (name === 'discovery') {
    const d = world.discoveries.find((x) => x.name === 'Ancient Beacon');
    const planet = world.planets.find((p) => p.name === 'Gloam');
    ship.vx = 10; ship.vy = -8; ship.angle = -0.9;
    ship.fuel = 71; ship.hull = 94;
    ship.credits = 5120;
    ship.cargo = { CRYONITE: 6, VOIDGLASS: 2 };
    d.revealed = true; d.x = planet.x + 300; d.y = planet.y - 340;
    ship.x = d.x - 140; ship.y = d.y + 90;
    game.scanner.pulses.push({ x: d.x, y: d.y, r: 180, max: 520, life: 1.3 });
    game.scanner.pulses.push({ x: d.x, y: d.y, r: 90, max: 520, life: 1.5 });
    game.planetsSurveyed = 8;
    for (const n of ['Tarn', 'Kestrel', 'Dross', 'Mire', 'Ember', 'Hoarfrost', 'Gloam', 'Nadir']) {
      const p = world.planets.find((q) => q.name === n);
      if (p) p.surveyed = true;
    }
    game.discoveriesFound = 4;
    game.medalsEarned = 4;
    game.contracts[6].status = 'active';
    setLog(game, [
      [5, 'ANCIENT BEACON FOUND — it sings in a dead language.', 'discovery'],
      [5, 'SCAN: Beacon marks a Voidglass field on the map.', 'info'],
      [5, 'Sold 4 Aurum at Vermilion — 372 cr.', 'trade'],
      [4, 'Surveyed Nadir — 130 cr. Barren rock, thin ore.', 'info'],
    ]);
    game.banner = { text: 'DISCOVERY: ANCIENT BEACON  +500 cr', kind: 'discovery', life: 10 };
    game.prompt = 'Press E to collect the beacon — it changes the map';
    game.animT = 2.3;
  }
  return true;
}
