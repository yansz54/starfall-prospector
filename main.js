// STARFALL PROSPECTOR — main.js
// The loop: title, flight, star map, docked trading, win. One update per frame,
// one render per frame, deterministic from the seed. ?shot= fast-forwards to a
// scripted moment for screenshots; ?seed= re-rolls the sector.

import { GAME, UPGRADES } from './config.js';
import { generateSector, nearestPlanet, nearestStation, nearestAsteroid, dist } from './world.js';
import { createShip, thrustShip, collideShip, rescueCheck, wreckCheck, cargoCount } from './ship.js';
import { createScanner, fireScan, updateScanner, collectDiscovery } from './scan.js';
import { createLog, logEntry } from './log.js';
import { createContractState, acceptContract, checkContract, sellCargo, buyFuel, buyUpgrade, mineAsteroid, surveyPlanet, upgradeById } from './economy.js';
import { createInput, bindInput, endFrameInput } from './input.js';
import { createCamera, renderGame, rankName } from './render.js';
import { createAudio, unlockAudio, playScan, playDiscovery, playCoin, playMine, playThud, playClick, setThrustHum } from './audio.js';
import { applyShot } from './shots.js';
import { MEDALS } from './config.js';

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || String(GAME.seed), 10) || GAME.seed;
const shotName = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  world: generateSector(seed),
  ship: createShip(),
  scanner: createScanner(),
  log: createLog(),
  contracts: createContractState(),
  upgradeDefs: UPGRADES,
  camera: createCamera(),
  input: createInput(),
  audio: createAudio(),
  state: 'title', // title | play | map | docked | win
  dockedStation: null,
  sol: 1,
  timeInSol: 0,
  planetsSurveyed: 0,
  discoveriesFound: 0,
  medalsEarned: 0,
  oreMinedTotal: 0,
  medals: MEDALS.map((m) => ({ ...m, earned: false })),
  prompt: '',
  banner: null,
  uiButtons: [],
  animT: 0,
  shotFrozen: false,
  shotName,
};

let lastT = performance.now();

function solNow() {
  return Math.floor(game.sol);
}

function addLog(text, kind) {
  logEntry(game.log, solNow(), text, kind || 'info');
}

function showBanner(text, kind) {
  game.banner = { text, kind: kind || 'info', life: 4 };
}

function awardMedals() {
  const stats = {
    discoveriesFound: game.discoveriesFound,
    oreMinedTotal: game.oreMinedTotal,
    planetsSurveyed: game.planetsSurveyed,
    credits: game.ship.credits,
  };
  for (const m of game.medals) {
    if (!m.earned && m.check(stats)) {
      m.earned = true;
      game.medalsEarned++;
      addLog(`MEDAL EARNED: ${m.name} — ${m.desc}`, 'discovery');
      playDiscovery(game.audio);
    }
  }
}

function surveyCount() {
  return game.world.planets.filter((p) => p.surveyed).length;
}

function onKey(code) {
  unlockAudio(game.audio);
  if (code === 'Enter') {
    if (game.state === 'title') {
      game.state = 'play';
      addLog('Launched from Helio Gate Station. Fuel 100. Good hunting.', 'info');
    } else if (game.state === 'win') {
      game.state = 'play';
    }
    return;
  }
  if (code === 'KeyM') {
    if (game.state === 'play') game.state = 'map';
    else if (game.state === 'map') game.state = 'play';
    playClick(game.audio);
    return;
  }
  if (code === 'KeyU') {
    game.audio.muted = !game.audio.muted;
    addLog(game.audio.muted ? 'Audio muted.' : 'Audio on.', 'info');
    return;
  }
  if (code === 'Escape') {
    if (game.state === 'map') game.state = 'play';
    else if (game.state === 'docked') { game.state = 'play'; game.dockedStation = null; }
    return;
  }
  if (code === 'KeyE' && game.state === 'play') {
    // Tap actions: docking and collecting fire on the press itself, so a quick
    // tap always lands; mining and surveying keep needing hold-E in update().
    tryTapInteract();
    return;
  }
  if (code === 'KeyF' && game.state === 'play') {
    fireScan(game.scanner, game.ship, game.world, (t) => addLog(t, 'info'));
    playScan(game.audio);
    return;
  }
}

bindInput(game.input, canvas, onKey);
canvas.addEventListener('click', () => {
  unlockAudio(game.audio);
  if (game.state === 'title') {
    game.state = 'play';
    addLog('Launched from Helio Gate Station. Fuel 100. Good hunting.', 'info');
  }
});

function handleDockClicks() {
  const c = game.input.clicked;
  if (!c || game.state !== 'docked' || !game.dockedStation) return;
  for (const b of game.uiButtons) {
    if (!b.enabled) continue;
    if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
      const station = game.dockedStation;
      const ship = game.ship;
      if (b.action === 'sell') {
        const r = sellCargo(ship, station);
        addLog(`Sold ${r.sold} ore at ${station.name} — ${r.earned} cr.`, 'trade');
        playCoin(game.audio);
      } else if (b.action === 'fuel') {
        const r = buyFuel(ship, station, 999);
        addLog(r.bought > 0 ? `Refuelled ${r.bought} units — ${r.cost} cr.` : 'Fuel tank already full.', 'trade');
        playCoin(game.audio);
      } else if (b.action === 'repair') {
        const missing = Math.ceil(100 - ship.hull);
        const cost = Math.min(Math.floor(ship.credits / GAME.repairCostPerHull), missing) * GAME.repairCostPerHull;
        const points = Math.floor(cost / GAME.repairCostPerHull);
        ship.hull += points;
        ship.credits -= cost;
        addLog(`Hull repaired +${points}% — ${cost} cr.`, 'trade');
        playCoin(game.audio);
      } else if (b.action === 'upgrade') {
        const def = upgradeById(b.arg);
        const r = buyUpgrade(ship, def);
        if (r.ok) {
          addLog(`Installed ${def.name} Mk ${r.tier} — ${r.cost} cr.`, 'trade');
          playCoin(game.audio);
        }
      } else if (b.action === 'contract') {
        if (acceptContract(game.contracts, b.arg, solNow())) {
          const cc = game.contracts.find((x) => x.id === b.arg);
          addLog(`Contract taken: ${cc.name} — ${cc.reward} cr, ${cc.deadline} sol.`, 'mission');
          playClick(game.audio);
        }
      }
      return;
    }
  }
}

function handleNavClick() {
  const c = game.input.clicked;
  if (!c || game.state !== 'play') return;
  // Click a planet in the world view to set a nav target.
  const cam = game.camera;
  const wx = c.x + cam.x; const wy = c.y + cam.y;
  let best = null; let bd = 90;
  for (const p of game.world.planets) {
    const d = dist(wx, wy, p.x, p.y);
    if (d < p.size + 40 && d < bd + p.size) { best = p; bd = d; }
  }
  if (best) {
    game.ship.navTarget = { x: best.x, y: best.y, label: best.name };
    addLog(`Nav target set: ${best.name} (${best.type}).`, 'info');
    playClick(game.audio);
  }
}

function tryTapInteract() {
  const ship = game.ship;
  const station = nearestStation(game.world, ship.x, ship.y, GAME.dockRadius);
  if (station && Math.hypot(ship.vx, ship.vy) < GAME.dockMaxSpeed) {
    game.state = 'docked';
    game.dockedStation = station;
    ship.vx = 0; ship.vy = 0;
    addLog(`Docked at ${station.name}.`, 'trade');
    playClick(game.audio);
    return;
  }
  const discovery = game.world.discoveries.find((d) => !d.found && d.revealed && dist(ship.x, ship.y, d.x, d.y) < 90);
  if (discovery) {
    collectDiscovery(ship, game.world, (dd) => {
      game.discoveriesFound++;
      addLog(dd.text, 'discovery');
      showBanner(`DISCOVERY: ${dd.name.toUpperCase()}  +${dd.reward} cr`, 'discovery');
      playDiscovery(game.audio);
    });
    awardMedals();
  }
}

function update(dt) {
  const ship = game.ship;
  const input = game.input;
  game.animT += dt;
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
  if (game.state !== 'play') return;

  // Sol clock: time pressure on every contract.
  game.timeInSol += dt;
  if (game.timeInSol >= GAME.solSeconds) {
    game.timeInSol = 0;
    game.sol += 1;
  }
  updateScanner(game.scanner, dt);
  setThrustHum(game.audio, false);

  // Brake: Space kills velocity fast.
  if (input.brake) {
    ship.vx *= Math.pow(0.05, dt);
    ship.vy *= Math.pow(0.05, dt);
  }
  thrustShip(ship, input, dt);
  if (ship.thrusting) setThrustHum(game.audio, true);
  collideShip(ship, game.world, (t) => { addLog(t, 'warning'); playThud(game.audio); });

  // Context: what is in reach right now.
  const planet = nearestPlanet(game.world, ship.x, ship.y, 120);
  const station = nearestStation(game.world, ship.x, ship.y, GAME.dockRadius);
  const rock = nearestAsteroid(game.world, ship.x, ship.y, 130);
  const discovery = game.world.discoveries.find((d) => !d.found && d.revealed && dist(ship.x, ship.y, d.x, d.y) < 90);
  ship.mining = null;
  game.prompt = '';
  if (station && Math.hypot(ship.vx, ship.vy) < GAME.dockMaxSpeed) {
    game.prompt = `Press E to dock at ${station.name}`;
  } else if (discovery) {
    game.prompt = `Press E to collect the ${discovery.kind}`;
  } else if (planet && !planet.surveyed) {
    game.prompt = `Hold E to survey ${planet.name} (${planet.type})`;
  } else if (rock) {
    game.prompt = `Hold E to mine ${rock.ore} — ${rock.amount} left`;
  }

  if (input.interact) {
    if (station && Math.hypot(ship.vx, ship.vy) < GAME.dockMaxSpeed) {
      game.state = 'docked';
      game.dockedStation = station;
      ship.vx = 0; ship.vy = 0;
      addLog(`Docked at ${station.name}.`, 'trade');
      playClick(game.audio);
    } else if (discovery) {
      const d = collectDiscovery(ship, game.world, (dd) => {
        game.discoveriesFound++;
        addLog(dd.text, 'discovery');
        showBanner(`DISCOVERY: ${dd.name.toUpperCase()}  +${dd.reward} cr`, 'discovery');
        playDiscovery(game.audio);
      });
      if (d) awardMedals();
    } else if (planet && !planet.surveyed) {
      const pay = surveyPlanet(ship, planet, dt, (pl, p) => {
        game.planetsSurveyed = surveyCount();
        addLog(`Surveyed ${pl.name} — ${p} cr. ${pl.type} world, ${pl.ores.join('/')} veins.`, 'info');
        showBanner(`SURVEYED ${pl.name.toUpperCase()}  +${p} cr`, 'info');
        playCoin(game.audio);
        awardMedals();
        if (game.planetsSurveyed >= 12) {
          game.state = 'win';
          addLog('SECTOR SURVEY COMPLETE — all 12 planets charted. VOIDMASTER.', 'discovery');
        }
      });
    } else if (rock) {
      const got = mineAsteroid(ship, rock, dt);
      if (got > 0) {
        ship.mining = rock;
        game.oreMinedTotal += got;
        if (Math.random() < dt * 2) playMine(game.audio);
        awardMedals();
      } else if (cargoCount(ship) >= ship.cargoMax) {
        game.prompt = 'Cargo hold full — dock and sell!';
      }
    }
  } else {
    ship.surveying = null;
  }

  // Contracts tick: completions and expiries.
  for (const c of game.contracts) {
    checkContract(game.contracts, c, ship, game.world, solNow(), (cc) => {
      addLog(`Contract complete: ${cc.name} — ${cc.reward} cr.`, 'mission');
      showBanner(`CONTRACT DONE: ${cc.name.toUpperCase()}  +${cc.reward} cr`, 'info');
      playCoin(game.audio);
    });
  }
  for (const c of game.contracts) {
    if (c.status === 'active' && solNow() - c.acceptedSol > c.deadline) {
      c.status = 'failed';
      addLog(`Contract FAILED (deadline): ${c.name}.`, 'warning');
    }
  }

  rescueCheck(ship, game.world, dt, (t) => { addLog(t, 'warning'); showBanner('RESCUED — TOWED HOME', 'info'); });
  wreckCheck(ship, (t) => { addLog(t, 'warning'); showBanner('SHIP REBUILT AT HELIO GATE', 'info'); });
  handleNavClick();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  // Dock clicks are handled outside update(): update() only runs in play state.
  if (game.state === 'docked') handleDockClicks();
  if (!game.shotFrozen) update(dt);
  else {
    // Frozen screenshot state: keep pulses and banner alive for the render.
    game.animT += 0;
  }
  renderGame(ctx, game, game.animT);
  endFrameInput(game.input);
  requestAnimationFrame(frame);
}

// Boot: title screen, or a scripted screenshot state.
if (shotName) {
  applyShot(game, shotName);
  game.state = game.state === 'title' ? 'play' : game.state;
  if (shotName === 'map') game.state = 'map';
  if (shotName === 'trade') game.state = 'docked';
} else {
  addLog('STARFALL PROSPECTOR online. Sector seed ' + seed + '.', 'info');
}
requestAnimationFrame(frame);

// Expose a tiny probe handle for automated play-tests.
window.__prospector = {
  game,
  state: () => {
    const ship = game.ship;
    const rock = nearestAsteroid(game.world, ship.x, ship.y, 1e9);
    const station = nearestStation(game.world, ship.x, ship.y, 1e9);
    return {
      state: game.state,
      fuel: ship.fuel,
      credits: ship.credits,
      cargo: { ...ship.cargo },
      planetsSurveyed: game.planetsSurveyed,
      discoveriesFound: game.discoveriesFound,
      logCount: game.log.entries.length,
      contracts: game.contracts.map((c) => ({ id: c.id, status: c.status })),
      x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy,
      hull: ship.hull,
      nearestRock: rock ? { x: rock.x, y: rock.y, ore: rock.ore, amount: rock.amount } : null,
      nearestStation: station ? { x: station.x, y: station.y, name: station.name } : null,
    };
  },
};
