// Lanternfin Bay — the screenshot scenes behind ?shot=fight|shop|bite|cast.
// Each scene builds a real mid-day state with the game's own rules and objects: the same
// fish, log, coins and tackle a player would earn, staged at the moment that tells the
// story. The cover is the fight: a Lantern Koi leaping on a taut, loaded line, the catch
// counter already at 3 — water, line, fish, counted catch in one frame. The shop scene
// opens the real day-end panel over the water, its log priced from the same entries.

import { FIELD, SPECIES } from './config.js';
import { PHASE_AIM, PHASE_BITE, PHASE_FIGHT, PHASE_SHOP, PHASE_WAIT } from './world.js';

function seedLog(world) {
  const s = world.state;
  s.log = [
    { name: 'Puddle Sunperch', weight: 0.6, value: 5, day: 1 },
    { name: 'Copperback Bream', weight: 1.8, value: 20, day: 1 },
    { name: 'Reed Darter', weight: 0.4, value: 5, day: 1 },
    { name: 'Lantern Koi', weight: 2.6, value: 42, day: 1 },
  ];
  s.catches = 4;
  s.dayCoins = 72;
  s.coins = 118;
}

function pickFish(world, speciesId) {
  const s = world.state;
  for (const f of s.fish) {
    if (f.species.id === speciesId) return f;
  }
  // No fish of that species cruised into this lake: re-dress the first fish as it, so the
  // staged scene still shows the species the scene is about.
  const f = s.fish[0];
  const species = SPECIES.find((sp) => sp.id === speciesId);
  if (species) f.species = species;
  return f;
}

export function stageShot(name, world) {
  const s = world.state;
  world.startGame();
  seedLog(world);
  s.dayTime = 104; // golden hour: the light the game is named for

  if (name === 'shop') {
    s.phase = PHASE_SHOP;
    return { screen: 'shop' };
  }

  if (name === 'bite') {
    const f = pickFish(world, 'bream');
    s.phase = PHASE_BITE;
    s.bobber.x = 742;
    s.bobber.inWater = true;
    s.bobber.depth = 4.4;
    s.bobber.sink = 48;
    s.biteTimer = 0.62;
    s.hookedFish = f;
    f.x = 788; f.y = FIELD.waterY + 74; f.dir = -1;
    return { screen: 'play' };
  }

  if (name === 'cast') {
    s.phase = PHASE_AIM;
    s.charging = true;
    s.charge = 0.72;
    s.spotIndex = 2;
    return { screen: 'play' };
  }

  // Default: the fight — cover scene.
  const f = pickFish(world, 'koi');
  s.phase = PHASE_FIGHT;
  s.tension = 58;
  s.hooked = {
    fish: f,
    weight: 2.6,
    stamina: 46,
    distance: 218,
    runTimer: 1.2,
    running: false,
    leapTimer: 3,
    leaping: 0.3,
  };
  f.hooked = true;
  f.x = 460;
  f.y = FIELD.waterY - 30;
  f.dir = -1;
  // Spray where the koi breaches: the splash particles are the game's own effect objects,
  // frozen mid-arc at the leap's peak so the still frame keeps the water it threw up.
  const arc = [[-52, 4], [-40, -12], [-28, -22], [-15, -28], [-4, -31], [6, -30], [17, -25], [28, -17], [39, -7], [48, 3], [-22, -8], [11, -14], [0, -18], [-34, 0]];
  for (const [dx, dy] of arc) {
    s.splashes.push({ x: 462 + dx, y: FIELD.waterY + 6 + dy, vx: 0, vy: 0, age: 0.1, life: 0.9, r: 2.2 + ((dx * dx) % 3) });
  }
  s.message = 'Lantern Koi! Keep the tension in the green — hold to reel, ease off when it runs.';
  s.messageTimer = 9;
  return { screen: 'play' };
}

export function stageWaitScene(world) {
  const s = world.state;
  s.phase = PHASE_WAIT;
  return { screen: 'play' };
}
