// STARFALL PROSPECTOR — config.js
// Every number the game runs on: the sector, its planets, ores, prices, ship, contracts
// and discoveries. One file so a balance change never needs a hunt through the code.

export const GAME = {
  name: 'STARFALL PROSPECTOR',
  seed: 20261204,
  canvasWidth: 1280,
  canvasHeight: 800,
  // One sol (game day) lasts 90 real seconds of play.
  solSeconds: 90,
  // Fuel burns while thrusting; a full tank is 100 units.
  fuelMax: 100,
  fuelBurnPerSecond: 6,
  // Hull repairs cost credits per point at any station.
  repairCostPerHull: 4,
  // Running dry far from home: the rescue tug tows you back for this fee.
  rescueFee: 60,
  // Docking needs the ship slow and inside the dock ring.
  dockRadius: 150,
  dockMaxSpeed: 90,
};

// Five ores. Each station buys and sells at its own price, so a route is a decision:
// haul cheap Ferrite home, or burn fuel to Vermilion where Aurum pays double.
export const ORES = {
  FERRITE: { name: 'Ferrite', color: '#b08968', basePrice: 12, mass: 1 },
  SILICATE: { name: 'Silicate', color: '#7dd3fc', basePrice: 18, mass: 1 },
  CRYONITE: { name: 'Cryonite', color: '#67e8f9', basePrice: 34, mass: 1 },
  AURUM: { name: 'Aurum', color: '#fbbf24', basePrice: 58, mass: 1 },
  VOIDGLASS: { name: 'Voidglass', color: '#c084fc', basePrice: 120, mass: 2 },
};
export const ORE_KEYS = Object.keys(ORES);

// Three star systems, four planets each: 12 planets to survey.
export const SYSTEMS = [
  {
    id: 'helio', name: 'HELIO GATE', cx: 0, cy: 0, starColor: '#fde68a', starRadius: 90,
    blurb: 'Home system. Safe lanes, thin ore.',
    station: { name: 'Helio Gate Station', dx: 260, dy: -140, fuelPrice: 2, priceMul: { FERRITE: 1.0, SILICATE: 1.0, CRYONITE: 0.9, AURUM: 0.9, VOIDGLASS: 0.8 } },
  },
  {
    id: 'vermilion', name: 'VERMILION REACH', cx: 2600, cy: -900, starColor: '#fca5a5', starRadius: 110,
    blurb: 'Red giant. Rich Aurum, hot lanes.',
    station: { name: 'Vermilion Exchange', dx: -300, dy: 180, fuelPrice: 3, priceMul: { FERRITE: 1.1, SILICATE: 1.2, CRYONITE: 1.3, AURUM: 1.6, VOIDGLASS: 1.2 } },
  },
  {
    id: 'pale', name: 'THE PALE', cx: -2400, cy: 1300, starColor: '#a5b4fc', starRadius: 70,
    blurb: 'Dead blue dwarf. Voidglass sleeps here.',
    station: { name: 'Pale Outpost', dx: 220, dy: 160, fuelPrice: 4, priceMul: { FERRITE: 0.9, SILICATE: 1.0, CRYONITE: 1.4, AURUM: 1.2, VOIDGLASS: 1.8 } },
  },
];

// 12 planets: name, system, orbit radius, size, type, surface palette, ore mix.
export const PLANETS = [
  { name: 'Tarn', system: 'helio', orbit: 520, size: 46, type: 'Terran', colors: ['#4ade80', '#166534', '#38bdf8'], ores: ['FERRITE', 'SILICATE'], richness: 1 },
  { name: 'Kestrel', system: 'helio', orbit: 820, size: 64, type: 'Ringed Giant', colors: ['#f59e0b', '#b45309', '#fde68a'], ores: ['SILICATE', 'CRYONITE'], richness: 1, ringed: true },
  { name: 'Dross', system: 'helio', orbit: 1150, size: 38, type: 'Barren', colors: ['#a8a29e', '#57534e', '#78716c'], ores: ['FERRITE'], richness: 2 },
  { name: 'Mire', system: 'helio', orbit: 1450, size: 52, type: 'Ocean', colors: ['#0ea5e9', '#075985', '#22d3ee'], ores: ['SILICATE', 'CRYONITE'], richness: 1 },
  { name: 'Ember', system: 'vermilion', orbit: 480, size: 50, type: 'Lava', colors: ['#ef4444', '#7f1d1d', '#f97316'], ores: ['CRYONITE', 'AURUM'], richness: 2 },
  { name: 'Cinderfell', system: 'vermilion', orbit: 780, size: 42, type: 'Desert', colors: ['#fbbf24', '#92400e', '#fde68a'], ores: ['FERRITE', 'AURUM'], richness: 1 },
  { name: "Kestrel's Maw", system: 'vermilion', orbit: 1080, size: 78, type: 'Ringed Giant', colors: ['#fb7185', '#9f1239', '#fda4af'], ores: ['AURUM', 'CRYONITE'], richness: 2, ringed: true },
  { name: 'Vigil', system: 'vermilion', orbit: 1400, size: 36, type: 'Toxic', colors: ['#a3e635', '#3f6212', '#84cc16'], ores: ['SILICATE', 'AURUM'], richness: 1 },
  { name: 'Hoarfrost', system: 'pale', orbit: 460, size: 44, type: 'Ice', colors: ['#e0f2fe', '#38bdf8', '#f0f9ff'], ores: ['CRYONITE', 'VOIDGLASS'], richness: 2 },
  { name: 'Gloam', system: 'pale', orbit: 760, size: 58, type: 'Crystal', colors: ['#c084fc', '#6b21a8', '#e9d5ff'], ores: ['VOIDGLASS', 'CRYONITE'], richness: 2 },
  { name: 'Nadir', system: 'pale', orbit: 1060, size: 40, type: 'Barren', colors: ['#94a3b8', '#334155', '#64748b'], ores: ['FERRITE', 'VOIDGLASS'], richness: 1 },
  { name: 'Wisp', system: 'pale', orbit: 1360, size: 30, type: 'Moon', colors: ['#f1f5f9', '#94a3b8', '#e2e8f0'], ores: ['SILICATE', 'VOIDGLASS'], richness: 1 },
];

// Six upgrades, each with two tiers (Mk II, Mk III): 12 purchases in all.
export const UPGRADES = [
  { id: 'engine', name: 'Ion Engine', desc: '+25% thrust, +15 top speed', costs: [400, 1100], apply: (s, tier) => { s.thrust = 240 + 60 * tier; s.maxSpeed = 300 + 45 * tier; } },
  { id: 'tank', name: 'Fuel Tank', desc: '+40 max fuel', costs: [350, 950], apply: (s, tier) => { s.fuelMax = 100 + 40 * tier; } },
  { id: 'drill', name: 'Mining Drill', desc: '+60% mining rate', costs: [450, 1200], apply: (s, tier) => { s.mineRate = 2.2 + 1.3 * tier; } },
  { id: 'scanner', name: 'Deep Scanner', desc: '+70% scan radius', costs: [500, 1300], apply: (s, tier) => { s.scanRadius = 520 + 360 * tier; } },
  { id: 'cargo', name: 'Cargo Hold', desc: '+12 cargo space', costs: [300, 850], apply: (s, tier) => { s.cargoMax = 24 + 12 * tier; } },
  { id: 'shield', name: 'Ablative Shield', desc: '-40% collision damage', costs: [380, 1000], apply: (s, tier) => { s.shield = 0.4 * tier; } },
];

// Nine contracts on the mission board. Types: deliver ore, survey a planet, salvage a
// discovery, or run a timed courier leg. Deadlines are in sols from acceptance.
export const CONTRACTS = [
  { id: 'c1', name: 'Ferrite for the Foundry', type: 'deliver', ore: 'FERRITE', amount: 10, station: 'helio', reward: 220, deadline: 4 },
  { id: 'c2', name: 'Cryonite Coils', type: 'deliver', ore: 'CRYONITE', amount: 6, station: 'vermilion', reward: 380, deadline: 5 },
  { id: 'c3', name: 'Aurum Reserve', type: 'deliver', ore: 'AURUM', amount: 5, station: 'vermilion', reward: 520, deadline: 6 },
  { id: 'c4', name: 'Survey: Tarn', type: 'survey', planet: 'Tarn', reward: 180, deadline: 3 },
  { id: 'c5', name: 'Survey: Hoarfrost', type: 'survey', planet: 'Hoarfrost', reward: 260, deadline: 5 },
  { id: 'c6', name: "Survey: Kestrel's Maw", type: 'survey', planet: "Kestrel's Maw", reward: 340, deadline: 6 },
  { id: 'c7', name: 'Salvage the Black Box', type: 'salvage', discovery: 'Black Box', reward: 300, deadline: 5 },
  { id: 'c8', name: 'Voidglass Run', type: 'deliver', ore: 'VOIDGLASS', amount: 3, station: 'pale', reward: 640, deadline: 7 },
  { id: 'c9', name: 'Courier: Pale to Helio', type: 'courier', from: 'pale', to: 'helio', reward: 290, deadline: 2 },
];

// Eight hidden discoveries. Each one logs, pays, and changes the next move:
// a beacon reveals the richest field, a derelict hands over a free upgrade part.
export const DISCOVERIES = [
  { id: 'd1', name: 'Derelict Freighter', kind: 'Derelict', reward: 350, text: 'Derelict freighter "MSV Halcyon" — crew gone, cargo intact. Salvaged 350 cr of parts.' },
  { id: 'd2', name: 'Ancient Beacon', kind: 'Beacon', reward: 500, text: 'ANCIENT BEACON FOUND — it sings in a dead language and marks a Voidglass field on the map.' },
  { id: 'd3', name: 'Alien Artifact', kind: 'Artifact', reward: 600, text: 'Alien artifact: a warm tetrahedron that hums. The Exchange will pay 600 cr for it.' },
  { id: 'd4', name: 'Ice Comet', kind: 'Comet', reward: 200, text: 'Ice comet "Long Winter" — pure Cryonite core. Mining here is twice as fast.' },
  { id: 'd5', name: 'Black Box', kind: 'Salvage', reward: 300, text: 'Black box recovered from a lost surveyor. Its last log names a rich Aurum belt.' },
  { id: 'd6', name: 'Lost Probe', kind: 'Probe', reward: 250, text: 'Lost probe "Kite-9" recovered — its star charts add +1 survey to the log.' },
  { id: 'd7', name: 'Crystal Cave', kind: 'Cave', reward: 450, text: 'Crystal cave on Gloam — Voidglass veins glow in the dark. The Pale just got richer.' },
  { id: 'd8', name: 'Rogue AI Core', kind: 'AI Core', reward: 550, text: 'Rogue AI core, still polite. It trades star charts for 550 cr and a warning about the dark.' },
];

// Six medals for the rank ladder.
export const MEDALS = [
  { id: 'm1', name: 'First Light', desc: 'First discovery logged', check: (s) => s.discoveriesFound >= 1 },
  { id: 'm2', name: 'Prospector', desc: 'Mine 25 ore in one run', check: (s) => s.oreMinedTotal >= 25 },
  { id: 'm3', name: 'Surveyor', desc: 'Survey 6 of 12 planets', check: (s) => s.planetsSurveyed >= 6 },
  { id: 'm4', name: 'Tycoon', desc: 'Hold 10,000 credits at once', check: (s) => s.credits >= 10000 },
  { id: 'm5', name: 'Voidmaster', desc: 'Find all 8 discoveries', check: (s) => s.discoveriesFound >= 8 },
  { id: 'm6', name: 'Completionist', desc: 'Survey all 12 planets', check: (s) => s.planetsSurveyed >= 12 },
];

export const RANKS = [
  { at: 0, name: 'ROOKIE' },
  { at: 3, name: 'PROSPECTOR' },
  { at: 6, name: 'SURVEYOR' },
  { at: 9, name: 'STARFALLER' },
  { at: 12, name: 'VOIDMASTER' },
];

// The ship every pilot starts in.
export function defaultShipStats() {
  return {
    thrust: 240, maxSpeed: 300, fuelMax: 100, mineRate: 2.2,
    scanRadius: 520, cargoMax: 24, shield: 0,
  };
}
