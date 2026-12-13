// Lanternfin Bay — every tuning number, species, spot and gear item in one place.
// The playfield is a fixed 1280x720 logical lake; the renderer scales it to the window,
// so no rule below depends on the screen size. The waterline sits at y=318: sky, dock and
// the angler live above it, the fish live below it, and the line crosses between them.

export const FIELD = { width: 1280, height: 720, waterY: 318, dockY: 268, floorY: 692 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 150;

export const ANGLER = { x: 148, y: 268, rodTipX: 252, rodTipY: 148 };

export const CAST = {
  minPower: 0.18,
  chargeRate: 0.85,
  minDist: 130,
  maxDist: 880,
  gravity: 1500,
  flightBase: 620,
};

export const BITE = { windowSeconds: 0.95, baseWaitMin: 1.6, baseWaitMax: 5.2 };

export const FIGHT = {
  reelSpeed: 64,
  tensionRise: 46,
  tensionFall: 58,
  greenLow: 34,
  greenHigh: 74,
  snapSeconds: 0.65,
  staminaDrainInGreen: 26,
  staminaDrainOffGreen: 9,
};

// Eight original species. depth is the band (in metres below the surface) the species
// cruises; shape picks the silhouette the renderer draws; valuePerKg prices the catch log.
export const SPECIES = [
  { id: 'sunperch', name: 'Puddle Sunperch', depthMin: 1, depthMax: 3, weightMin: 0.2, weightMax: 0.9, valuePerKg: 9, strength: 0.55, rarity: 30, body: '#f2a541', belly: '#ffd98a', shape: 'round', active: 'day' },
  { id: 'darter', name: 'Reed Darter', depthMin: 1, depthMax: 4, weightMin: 0.1, weightMax: 0.5, valuePerKg: 12, strength: 0.7, rarity: 24, body: '#7ec850', belly: '#d6f2ae', shape: 'dart', active: 'day' },
  { id: 'bream', name: 'Copperback Bream', depthMin: 3, depthMax: 6, weightMin: 0.6, weightMax: 2.2, valuePerKg: 11, strength: 0.9, rarity: 20, body: '#c96f3b', belly: '#f0b98a', shape: 'round', active: 'any' },
  { id: 'koi', name: 'Lantern Koi', depthMin: 2, depthMax: 5, weightMin: 0.8, weightMax: 3.4, valuePerKg: 16, strength: 1.0, rarity: 12, body: '#e4572e', belly: '#fff3e0', shape: 'koi', active: 'golden' },
  { id: 'eel', name: 'Moonlit Eel', depthMin: 5, depthMax: 9, weightMin: 0.7, weightMax: 2.8, valuePerKg: 18, strength: 1.15, rarity: 10, body: '#5b7fa6', belly: '#b9d2ea', shape: 'eel', active: 'dusk' },
  { id: 'skate', name: 'Stormray Skate', depthMin: 6, depthMax: 10, weightMin: 1.8, weightMax: 6.5, valuePerKg: 15, strength: 1.35, rarity: 7, body: '#6c5b7b', belly: '#cbb8dd', shape: 'ray', active: 'any' },
  { id: 'amberjack', name: 'Gilded Amberjack', depthMin: 4, depthMax: 8, weightMin: 2.5, weightMax: 9.0, valuePerKg: 22, strength: 1.6, rarity: 5, body: '#d9a441', belly: '#f7e3ae', shape: 'jack', active: 'golden' },
  { id: 'lanternfish', name: 'Abyss Lanternfish', depthMin: 8, depthMax: 11, weightMin: 0.4, weightMax: 1.6, valuePerKg: 34, strength: 1.25, rarity: 2, body: '#2e4057', belly: '#8fd8e8', shape: 'lantern', active: 'dusk' },
];

// Three spots, picked with 1/2/3 or by clicking the tabs: each favours different depths,
// so where you stand decides what can bite. depthAt maps cast distance to metres.
export const SPOTS = [
  { id: 'shallows', name: 'The Shallows', depthAt: (t) => 1 + t * 3.4, note: 'Sunperch & darters, close in' },
  { id: 'reedbed', name: 'The Reed Bed', depthAt: (t) => 2 + t * 5.6, note: 'Koi and bream among the reeds' },
  { id: 'channel', name: 'The Deep Channel', depthAt: (t) => 4 + t * 7.6, note: 'Eels, skate and the lanternfish' },
];

// Gear the shop sells. Rods throw farther and widen the safe tension band; lures shorten
// the wait for a bite and, for the lantern lure, call the rare dusk species.
export const RODS = [
  { id: 'twig', name: 'Twig Rod', price: 0, castBonus: 0, greenBonus: 0, blurb: 'A stick, a string, a hope.' },
  { id: 'bamboo', name: 'Bamboo Pro Rod', price: 45, castBonus: 0.16, greenBonus: 5, blurb: '+16% cast distance, wider green zone.' },
  { id: 'carbon', name: 'Carbon Lantern Rod', price: 130, castBonus: 0.34, greenBonus: 11, blurb: '+34% cast distance, widest green zone.' },
];

export const LURES = [
  { id: 'crumb', name: 'Bread Crumb', price: 0, biteBonus: 0, rareBonus: 0, blurb: 'Honest, plain, slow.' },
  { id: 'glowworm', name: 'Glow Worm', price: 35, biteBonus: 0.3, rareBonus: 0, blurb: 'Bites come 30% sooner.' },
  { id: 'lanternlure', name: 'Lantern Lure', price: 95, biteBonus: 0.45, rareBonus: 0.09, blurb: 'Bites 45% sooner; rare fish notice the light.' },
];

export const PALETTE = {
  ink: '#20303c',
  paper: '#fff7e6',
  panel: 'rgba(24, 42, 54, 0.88)',
  panelEdge: '#f2c94c',
  coin: '#f2c94c',
  good: '#57d977',
  warn: '#f25c4a',
  tension: '#f2a541',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'lanternfin-bay.best';
