// STARFALL PROSPECTOR — render.js
// Everything the eye sees: the sector (stars, nebulae, planets, belts, stations),
// the ship with its thrust and drift, scan pulses and mining beams, and the HUD —
// top bar, ship log, contracts, survey count, minimap and the dock board. One
// render pass, one canvas, so a screenshot is exactly what the pilot sees.

import { ORES, RANKS, MEDALS, GAME } from './config.js';
import { LOG_COLORS, recentLog } from './log.js';
import { dist } from './world.js';
import { cargoCount } from './ship.js';
import { cargoValue } from './economy.js';

const W = GAME.canvasWidth;
const H = GAME.canvasHeight;
const FONT = '12px monospace';
const FONT_BIG = 'bold 15px monospace';

export function createCamera() {
  return { x: 0, y: 0 };
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(6,12,30,0.84)';
  ctx.strokeStyle = 'rgba(56,189,248,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 10, y + 16);
    ctx.strokeStyle = 'rgba(56,189,248,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 21);
    ctx.lineTo(x + w - 10, y + 21);
    ctx.stroke();
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

export function rankName(planetsSurveyed) {
  let name = RANKS[0].name;
  for (const r of RANKS) if (planetsSurveyed >= r.at) name = r.name;
  return name;
}

// ---------- world ----------

function drawStarfield(ctx, world, cam, animT) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);
  for (const n of world.nebulae) {
    const sx = n.x - cam.x; const sy = n.y - cam.y;
    if (sx < -n.r || sx > W + n.r || sy < -n.r || sy > H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  for (const s of world.stars) {
    const par = s.layer === 0 ? 0.35 : 0.6;
    const sx = (s.x * par - cam.x * par) % (W + 40);
    const sy = (s.y * par - cam.y * par) % (H + 40);
    const px = sx < 0 ? sx + W + 40 : sx;
    const py = sy < 0 ? sy + H + 40 : sy;
    const tw = 0.5 + 0.5 * Math.sin(animT * 2 + s.tw);
    ctx.fillStyle = `rgba(226,232,240,${0.35 + 0.55 * tw})`;
    ctx.fillRect(px, py, s.r, s.r);
  }
}

function drawOrbitPaths(ctx, world, cam) {
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 1;
  for (const sys of world.systems) {
    for (const p of world.planets.filter((q) => q.system === sys.id)) {
      ctx.beginPath();
      ctx.ellipse(sys.cx - cam.x, sys.cy - cam.y, p.orbit, p.orbit * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawPlanet(ctx, p, cam, animT) {
  const sx = p.x - cam.x; const sy = p.y - cam.y;
  if (sx < -p.size - 120 || sx > W + p.size + 120 || sy < -p.size - 120 || sy > H + p.size + 120) return;
  if (p.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(253,230,138,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 1.9, p.size * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(sx - p.size * 0.35, sy - p.size * 0.35, p.size * 0.1, sx, sy, p.size);
  g.addColorStop(0, p.colors[0]);
  g.addColorStop(0.55, p.colors[1]);
  g.addColorStop(1, p.colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
  ctx.fill();
  // Surface features: craters and bands, seeded per planet.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const f of p.features) {
    const fx = sx + Math.cos(f.a) * f.r * p.size;
    const fy = sy + Math.sin(f.a) * f.r * p.size;
    ctx.beginPath();
    ctx.arc(fx, fy, f.s * p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
  ctx.stroke();
}

// Labels are drawn in a separate pass after the HUD, so no name is ever
// hidden behind a panel or the top bar. Labels that would land in the top
// or bottom HUD band are skipped for that frame.
function drawPlanetLabel(ctx, p, cam) {
  const sx = p.x - cam.x; const sy = p.y - cam.y;
  if (sx < -p.size - 120 || sx > W + p.size + 120 || sy < -p.size - 120 || sy > H + p.size + 120) return;
  const ly = sy + p.size + 16;
  if (ly < 54 || ly > 744) return;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = p.surveyed ? '#4ade80' : '#e2e8f0';
  ctx.fillText(p.name.toUpperCase(), sx, ly);
  ctx.font = '10px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(p.surveyed ? 'SURVEYED' : `${p.type} — ${p.ores.join(' / ')}`, sx, ly + 14);
}

function drawStation(ctx, s, cam, animT) {
  const sx = s.x - cam.x; const sy = s.y - cam.y;
  if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(animT * 0.15);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -42);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.5)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStationLabel(ctx, s, cam) {
  const sx = s.x - cam.x; const sy = s.y - cam.y;
  if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) return;
  if (sy + 62 < 54 || sy + 62 > 744) return;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(s.name.toUpperCase(), sx, sy + 62);
  ctx.font = '10px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('DOCK RING — press E inside', sx, sy + 76);
}

function drawAsteroid(ctx, a, cam) {
  const sx = a.x - cam.x; const sy = a.y - cam.y;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60 || a.amount <= 0) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = ORES[a.ore].color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  a.verts.forEach((v, i) => {
    const px = Math.cos(v.a) * v.r * a.radius;
    const py = Math.sin(v.a) * v.r * a.radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAsteroidLabel(ctx, a, cam) {
  if (a.amount < 8) return;
  const sx = a.x - cam.x; const sy = a.y - cam.y;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60 || a.amount <= 0) return;
  const ly = sy - a.radius - 6;
  if (ly < 54 || ly > 744) return;
  ctx.fillStyle = ORES[a.ore].color;
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(ORES[a.ore].name.toUpperCase(), sx, ly);
}

function drawDiscovery(ctx, d, cam, animT) {
  if (!d.revealed || d.found) return;
  const sx = d.x - cam.x; const sy = d.y - cam.y;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
  const pulse = 0.5 + 0.5 * Math.sin(animT * 3);
  ctx.strokeStyle = `rgba(251,191,36,${0.5 + 0.5 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 26 + pulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('?', sx, sy + 6);
}

function drawDiscoveryLabel(ctx, d, cam) {
  if (!d.revealed || d.found) return;
  const sx = d.x - cam.x; const sy = d.y - cam.y;
  if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;
  const ly = sy - 36;
  if (ly < 54 || ly > 744) return;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(d.kind.toUpperCase() + ' SIGNAL', sx, ly);
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x; const sy = ship.y - cam.y;
  // Engine trail.
  for (const p of ship.trail) {
    const alpha = p.life / 0.5;
    ctx.fillStyle = `rgba(251,146,60,${alpha * 0.7})`;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, 3 + (1 - alpha) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Solar wings.
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(-26, -2, 14, 5);
  ctx.fillRect(12, -2, 14, 5);
  // Dart hull.
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  // Engine flame while thrusting.
  if (ship.thrusting) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 22 + Math.random() * 6);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Mining beam.
  if (ship.mining) {
    const a = ship.mining;
    ctx.strokeStyle = 'rgba(251,191,36,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(a.x - cam.x, a.y - cam.y);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(a.x - cam.x, a.y - cam.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Survey ring.
  if (ship.surveying) {
    const pct = Math.round(ship.surveying.progress * 100);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ship.surveying.progress);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SURVEY ${pct}%`, sx, sy - 38);
  }
  // Nav target line.
  if (ship.navTarget) {
    ctx.strokeStyle = 'rgba(125,211,252,0.6)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ship.navTarget.x - cam.x, ship.navTarget.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NAV: ' + ship.navTarget.label, ship.navTarget.x - cam.x, ship.navTarget.y - cam.y - 14);
  }
}

function drawScanPulses(ctx, scanner, cam) {
  for (const p of scanner.pulses) {
    const alpha = Math.max(0, p.life / 1.6);
    ctx.strokeStyle = `rgba(103,232,249,${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------- HUD ----------

function drawTopBar(ctx, game) {
  const { ship, sol } = game;
  ctx.fillStyle = 'rgba(6,12,30,0.88)';
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(56,189,248,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 46);
  ctx.lineTo(W, 46);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('STARFALL PROSPECTOR', 14, 20);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('SOL ' + Math.floor(sol) + '  ·  ' + rankName(game.planetsSurveyed), 14, 37);
  // Credits.
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#4ade80';
  ctx.fillText('CR ' + Math.floor(ship.credits).toLocaleString('en-US'), 300, 20);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('CARGO ' + cargoCount(ship) + '/' + ship.cargoMax + '  ·  VALUE ' + cargoValue(ship, game.world).toLocaleString('en-US') + ' cr', 300, 37);
  // Fuel gauge.
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('FUEL', 560, 18);
  bar(ctx, 560, 24, 150, 10, ship.fuel / ship.fuelMax, ship.fuel < 25 ? '#f87171' : '#f59e0b');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(Math.floor(ship.fuel) + '/' + ship.fuelMax, 716, 33);
  // Hull gauge.
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('HULL', 800, 18);
  bar(ctx, 800, 24, 120, 10, ship.hull / 100, ship.hull < 30 ? '#f87171' : '#4ade80');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(Math.floor(ship.hull) + '%', 926, 33);
  // Survey progress.
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SURVEY', 1000, 18);
  bar(ctx, 1000, 24, 120, 10, game.planetsSurveyed / 12, '#38bdf8');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(game.planetsSurveyed + '/12', 1126, 33);
  // Discoveries + medals ride on the top row, right-aligned — the survey
  // value lives on the second row, so the two can never collide.
  ctx.font = '11px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText('DISCOVERIES ' + game.discoveriesFound + '/8  ·  MEDALS ' + game.medalsEarned + '/6', W - 14, 20);
  ctx.textAlign = 'left';
}

function drawLogPanel(ctx, game) {
  panel(ctx, 12, 58, 308, 216, 'SHIP LOG — WHAT WAS FOUND');
  ctx.font = FONT;
  let y = 88;
  for (const e of recentLog(game.log, 8)) {
    ctx.fillStyle = LOG_COLORS[e.kind] || '#cbd5e1';
    const lines = wrapText(ctx, `S${e.sol} ${e.text}`, 286);
    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, 22, y);
      y += 14;
    }
    y += 2;
  }
  if (game.log.entries.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('No entries yet. Fly, scan, find.', 22, 92);
  }
}

function drawContractPanel(ctx, game) {
  panel(ctx, W - 320, 58, 308, 216, 'CONTRACTS & MISSIONS');
  ctx.font = FONT;
  let y = 88;
  const active = game.contracts.filter((c) => c.status === 'active');
  const open = game.contracts.filter((c) => c.status === 'open');
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('ACTIVE (' + active.length + ')', 22 + W - 320, y);
  y += 16;
  for (const c of active.slice(0, 3)) {
    ctx.fillStyle = '#e2e8f0';
    const lines = wrapText(ctx, `• ${c.name} — ${c.reward} cr`, 286);
    for (const line of lines) { ctx.fillText(line, 22 + W - 320, y); y += 14; }
  }
  if (active.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('None — dock to take a contract.', 22 + W - 320, y);
    y += 14;
  }
  y += 6;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('ON THE BOARD (' + open.length + ')', 22 + W - 320, y);
  y += 16;
  for (const c of open.slice(0, 3)) {
    ctx.fillStyle = '#94a3b8';
    const lines = wrapText(ctx, `• ${c.name} — ${c.reward} cr, ${c.deadline} sol`, 286);
    for (const line of lines) { ctx.fillText(line, 22 + W - 320, y); y += 14; }
  }
  const done = game.contracts.filter((c) => c.status === 'done').length;
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`DONE ${done}  ·  FAILED ${game.contracts.filter((c) => c.status === 'failed').length}`, 22 + W - 320, 58 + 216 - 12);
}

function drawMinimap(ctx, game) {
  const x = 12; const y = H - 168; const w = 230; const h = 156;
  panel(ctx, x, y, w, h, 'SECTOR MAP');
  const minX = -3200; const maxX = 3600; const minY = -2200; const maxY = 2600;
  const sx = (wx) => x + 8 + ((wx - minX) / (maxX - minX)) * (w - 16);
  const sy = (wy) => y + 30 + ((wy - minY) / (maxY - minY)) * (h - 38);
  for (const s of game.world.systems) {
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(sx(s.cx), sy(s.cy), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of game.world.planets) {
    ctx.fillStyle = p.surveyed ? '#4ade80' : p.colors[0];
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.surveyed ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of game.world.stations) {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(sx(s.x) - 3, sy(s.y) - 3, 6, 6);
  }
  for (const d of game.world.discoveries) {
    if (d.revealed && !d.found) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', sx(d.x), sy(d.y) + 3);
    }
  }
  const ship = game.ship;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -6); ctx.lineTo(4, 5); ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawHints(ctx, game) {
  ctx.font = '11px monospace';
  ctx.fillStyle = 'rgba(148,163,184,0.9)';
  ctx.textAlign = 'right';
  const lines = [
    'WASD thrust · SPACE brake · E mine/survey/dock · F scan · M star map · U mute',
    'Click a planet to set a nav target. Fuel burns only while thrusting.',
  ];
  ctx.fillText(lines[0], W - 14, H - 30);
  ctx.fillText(lines[1], W - 14, H - 14);
  ctx.textAlign = 'left';
}

function drawPrompt(ctx, game) {
  const msg = game.prompt;
  if (!msg) return;
  ctx.font = 'bold 14px monospace';
  const w = ctx.measureText(msg).width + 28;
  const x = (W - w) / 2;
  ctx.fillStyle = 'rgba(6,12,30,0.88)';
  ctx.strokeStyle = '#fbbf24';
  ctx.beginPath();
  ctx.roundRect(x, H - 62, w, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText(msg, W / 2, H - 42);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b || b.life <= 0) return;
  const alpha = Math.min(1, b.life);
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 20px monospace';
  const w = ctx.measureText(b.text).width + 48;
  const x = (W - w) / 2;
  ctx.fillStyle = b.kind === 'discovery' ? 'rgba(120,53,15,0.92)' : 'rgba(6,12,30,0.92)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, 120, w, 44, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText(b.text, W / 2, 148);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ---------- overlays ----------

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(2,4,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 52px monospace';
  ctx.fillText('STARFALL', W / 2, 210);
  ctx.fillText('PROSPECTOR', W / 2, 268);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '16px monospace';
  ctx.fillText('Chart 12 planets. Mine 5 ores. Run 9 contracts. Find 8 discoveries.', W / 2, 310);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px monospace';
  ctx.fillText('Fuel burns only while you thrust. Time runs on every contract.', W / 2, 340);
  ctx.fillText('The Pale hides Voidglass. Vermilion pays double for Aurum.', W / 2, 364);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', W / 2, 430);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px monospace';
  ctx.fillText('WASD thrust · SPACE brake · E mine / survey / dock · F scan · M star map', W / 2, 480);
  ctx.fillText('Click a planet to set a nav target. Dock at stations to trade and take contracts.', W / 2, 504);
  ctx.textAlign = 'left';
}

function drawStarMap(ctx, game) {
  ctx.fillStyle = 'rgba(2,4,12,0.9)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('STAR MAP — THE SECTOR', W / 2, 60);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('M or Esc to close · click a planet to set a nav target', W / 2, 84);
  const minX = -3200; const maxX = 3600; const minY = -2200; const maxY = 2600;
  const mx = 120; const my = 120; const mw = W - 240; const mh = 480;
  ctx.strokeStyle = 'rgba(56,189,248,0.4)';
  ctx.strokeRect(mx, my, mw, mh);
  const sx = (wx) => mx + ((wx - minX) / (maxX - minX)) * mw;
  const sy = (wy) => my + ((wy - minY) / (maxY - minY)) * mh;
  for (const s of game.world.systems) {
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(sx(s.cx), sy(s.cy), 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#e2e8f0';
    // Name sits 26 above the star so it clears the station square; the
    // blurb is NOT drawn on the map — its long centred line crossed the
    // planet labels in the dense Helio cluster.
    ctx.fillText(s.name, sx(s.cx), sy(s.cy) - 26);
  }
  for (const p of game.world.planets) {
    ctx.fillStyle = p.surveyed ? '#4ade80' : p.colors[0];
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '11px monospace';
    ctx.fillStyle = p.surveyed ? '#4ade80' : '#cbd5e1';
    ctx.fillText(p.name + (p.surveyed ? ' ✓' : ''), sx(p.x), sy(p.y) - 10);
  }
  for (const s of game.world.stations) {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx(s.x) - 7, sy(s.y) - 7, 14, 14);
    ctx.font = '11px monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(s.name, sx(s.x), sy(s.y) + 22);
  }
  for (const d of game.world.discoveries) {
    if (d.revealed && !d.found) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 13px monospace';
      // Label below the marker: system names sit above their stars and
      // planet labels above their dots, so below is the clear side.
      ctx.fillText('? ' + d.kind, sx(d.x), sy(d.y) + 20);
    }
  }
  // Ship marker.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(sx(game.ship.x), sy(game.ship.y));
  ctx.rotate(game.ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Legend + survey tally.
  ctx.textAlign = 'left';
  ctx.font = '13px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`SURVEYED ${game.planetsSurveyed}/12  ·  DISCOVERIES ${game.discoveriesFound}/8  ·  CREDITS ${Math.floor(game.ship.credits)}  ·  FUEL ${Math.floor(game.ship.fuel)}`, mx, my + mh + 30);
  ctx.fillStyle = '#4ade80';
  ctx.fillText('● surveyed', mx, my + mh + 52);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('▢ station', mx + 110, my + mh + 52);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('? discovery signal', mx + 210, my + mh + 52);
  ctx.textAlign = 'left';
}

function drawDocked(ctx, game) {
  const station = game.dockedStation;
  if (!station) return;
  ctx.fillStyle = 'rgba(2,4,12,0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(station.name.toUpperCase() + ' — DOCKED', W / 2, 56);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Esc to undock · click a button to trade, refuel, repair or take a contract', W / 2, 80);
  ctx.textAlign = 'left';
  game.uiButtons = [];
  const btn = (x, y, w, h, label, action, arg, enabled) => {
    ctx.fillStyle = enabled ? 'rgba(14,165,233,0.85)' : 'rgba(100,116,139,0.5)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 4);
    ctx.textAlign = 'left';
    game.uiButtons.push({ x, y, w, h, action, arg, enabled });
  };

  // Trade panel: sell cargo.
  panel(ctx, 60, 100, 520, 250, 'TRADE — SELL CARGO (prices here)');
  ctx.font = FONT;
  let y = 140;
  const ship = game.ship;
  const ores = Object.keys(ship.cargo);
  if (ores.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('Hold is empty. Go mine an asteroid.', 76, y);
  }
  for (const ore of ores) {
    const qty = ship.cargo[ore];
    ctx.fillStyle = ORES[ore].color;
    ctx.fillText(`${ORES[ore].name} x${qty}`, 76, y);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${sellPriceText(station, ore)} cr each — ${qty * sellPriceText(station, ore)} cr`, 220, y);
    y += 22;
  }
  ctx.fillStyle = '#4ade80';
  ctx.font = FONT_BIG;
  ctx.fillText(`Cargo value here: ${cargoValueAt(ship, station)} cr`, 76, y + 8);
  btn(76, 300, 200, 32, 'SELL ALL CARGO', 'sell', null, ores.length > 0);

  // Fuel + repair panel.
  panel(ctx, 60, 370, 520, 150, 'FUEL & REPAIRS');
  ctx.font = FONT;
  ctx.fillStyle = '#e2e8f0';
  // Fuel and hull get their own lines — one shared line ran the two texts
  // into each other.
  ctx.fillText(`Fuel ${Math.floor(ship.fuel)}/${ship.fuelMax} — ${station.fuelPrice} cr per unit`, 76, 408);
  ctx.fillText(`Hull ${Math.floor(ship.hull)}% — repair ${GAME.repairCostPerHull} cr per point`, 76, 430);
  btn(76, 446, 150, 32, 'REFUEL FULL', 'fuel', null, ship.fuel < ship.fuelMax && ship.credits >= station.fuelPrice);
  btn(240, 446, 150, 32, 'REPAIR FULL', 'repair', null, ship.hull < 100 && ship.credits > 0);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Credits: ' + Math.floor(ship.credits).toLocaleString('en-US') + ' cr', 76, 502);

  // Upgrades panel.
  panel(ctx, 620, 100, 600, 250, 'UPGRADES — 6 SYSTEMS, 2 TIERS EACH');
  ctx.font = FONT;
  let uy = 140;
  for (const u of game.upgradeDefs) {
    const tier = ship.upgrades[u.id] || 0;
    const maxed = tier >= 2;
    const cost = maxed ? 0 : u.costs[tier];
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${u.name} Mk ${tier + 1} — ${u.desc}`, 636, uy);
    btn(1060, uy - 16, 140, 26, maxed ? 'MAXED' : `BUY ${cost} cr`, 'upgrade', u.id, !maxed && ship.credits >= cost);
    uy += 36;
  }

  // Contracts board.
  panel(ctx, 620, 370, 600, 250, 'CONTRACT BOARD — 9 CONTRACTS');
  ctx.font = FONT;
  let cy = 410;
  const open = game.contracts.filter((c) => c.status === 'open');
  for (const c of open.slice(0, 5)) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${c.name} — ${c.reward} cr, ${c.deadline} sol`, 636, cy);
    btn(1060, cy - 16, 140, 26, 'ACCEPT', 'contract', c.id, true);
    cy += 36;
  }
  if (open.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('Board is clear — every contract taken or done.', 636, cy);
  }
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`Contracts done: ${game.contracts.filter((c) => c.status === 'done').length} / 9`, 636, 370 + 250 - 14);
}

function sellPriceText(station, ore) {
  return Math.round(ORES[ore].basePrice * (station.priceMul[ore] ?? 1));
}

function cargoValueAt(ship, station) {
  let v = 0;
  for (const ore of Object.keys(ship.cargo)) v += ship.cargo[ore] * sellPriceText(station, ore);
  return v;
}

// ---------- main render ----------

function drawWorldLabels(ctx, game, cam) {
  const { world } = game;
  for (const s of world.systems) {
    const sx = s.cx - cam.x; const sy = s.cy - cam.y;
    const ly = sy - s.starRadius - 12;
    if (ly < 54 || ly > 744) continue;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(s.name, sx, ly);
  }
  for (const p of world.planets) drawPlanetLabel(ctx, p, cam);
  for (const s of world.stations) drawStationLabel(ctx, s, cam);
  for (const a of world.asteroids) drawAsteroidLabel(ctx, a, cam);
  for (const d of world.discoveries) drawDiscoveryLabel(ctx, d, cam);
  ctx.textAlign = 'left';
}

export function renderGame(ctx, game, animT) {
  const { world, ship, scanner } = game;
  // Camera follows the ship.
  game.camera.x = ship.x - W / 2;
  game.camera.y = ship.y - H / 2;
  const cam = game.camera;
  drawStarfield(ctx, world, cam, animT);
  drawOrbitPaths(ctx, world, cam);
  for (const s of world.systems) {
    const sx = s.cx - cam.x; const sy = s.cy - cam.y;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.starRadius * 2.2);
    g.addColorStop(0, s.starColor);
    g.addColorStop(0.35, s.starColor + '66');
    g.addColorStop(1, s.starColor + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s.starRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.starColor;
    ctx.beginPath();
    ctx.arc(sx, sy, s.starRadius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.planets) drawPlanet(ctx, p, cam, animT);
  for (const s of world.stations) drawStation(ctx, s, cam, animT);
  for (const a of world.asteroids) drawAsteroid(ctx, a, cam);
  for (const d of world.discoveries) drawDiscovery(ctx, d, cam, animT);
  drawScanPulses(ctx, scanner, cam);
  drawShip(ctx, ship, cam);

  if (game.state === 'title') { drawTitle(ctx, game); return; }
  drawTopBar(ctx, game);
  drawLogPanel(ctx, game);
  drawContractPanel(ctx, game);
  drawMinimap(ctx, game);
  drawHints(ctx, game);
  drawPrompt(ctx, game);
  drawBanner(ctx, game);
  // World labels last, so every name stays legible over the panels.
  drawWorldLabels(ctx, game, cam);
  if (game.state === 'map') drawStarMap(ctx, game);
  if (game.state === 'docked') drawDocked(ctx, game);
  if (game.state === 'win') {
    ctx.fillStyle = 'rgba(2,4,12,0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('SECTOR SURVEY COMPLETE', W / 2, 300);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '16px monospace';
    ctx.fillText('All 12 planets charted. You are a VOIDMASTER, prospector.', W / 2, 340);
    ctx.fillText('Keep flying — contracts, discoveries and medals are still out there.', W / 2, 368);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PRESS ENTER TO KEEP EXPLORING', W / 2, 420);
    ctx.textAlign = 'left';
  }
}
