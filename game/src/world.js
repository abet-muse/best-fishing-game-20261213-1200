// Lanternfin Bay — the fishing simulation, with no drawing and no browser in it.
// The day loop: aim and charge a cast, the bobber flies and lands, a fish that cruises at
// the right depth investigates, the bite window opens, then the fight: reel to close the
// distance while the line's tension stays survivable. Every landed fish is weighed,
// priced by species, counted, and written into the day's catch log, which the shop reads
// at dusk. step() advances one fixed step and returns event flags for sound and speech.

import { ANGLER, BITE, CAST, DAY_SECONDS, FIELD, FIGHT, LURES, RODS, SPECIES, SPOTS } from './config.js';
import { pickWeighted } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_AIM = 'aim';
export const PHASE_FLIGHT = 'flight';
export const PHASE_WAIT = 'wait';
export const PHASE_BITE = 'bite';
export const PHASE_FIGHT = 'fight';
export const PHASE_LANDED = 'landed';
export const PHASE_SHOP = 'shop';

export const EVENT_SPLASH = 1;
export const EVENT_BITE = 2;
export const EVENT_HOOKED = 4;
export const EVENT_LANDED = 8;
export const EVENT_SNAP = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_DAY_END = 64;
export const EVENT_REEL = 128;

const FISH_COUNT = 9;

function depthToY(depth) {
  return FIELD.waterY + 26 + depth * 30;
}

export function createWorld(random) {
  const state = {
    phase: PHASE_TITLE,
    day: 1,
    dayTime: 0,
    coins: 0,
    dayCoins: 0,
    catches: 0,
    log: [],
    rodIndex: 0,
    lureIndex: 0,
    ownedRods: [true, false, false],
    ownedLures: [true, false, false],
    spotIndex: 1,
    charge: 0,
    charging: false,
    chargeDir: 1,
    bobber: { x: ANGLER.rodTipX, y: ANGLER.rodTipY, vx: 0, vy: 0, inWater: false, depth: 0, sink: 0 },
    waitTimer: 0,
    hookedFish: null,
    biteTimer: 0,
    nibbles: 0,
    hooked: null,
    tension: 0,
    overTension: 0,
    reelHeld: false,
    landedTimer: 0,
    lastCatch: null,
    message: '',
    messageTimer: 0,
    fish: [],
    ripples: [],
    splashes: [],
    time: 0,
  };

  function spawnFish(index) {
    const spot = SPOTS[state.spotIndex];
    const table = SPECIES.filter((s) => s.depthMax >= spot.depthAt(0) - 1);
    const species = pickWeighted(random, table.length > 0 ? table : SPECIES);
    const depth = species.depthMin + random() * (species.depthMax - species.depthMin);
    const fromLeft = random() < 0.5;
    return {
      species,
      depth,
      x: fromLeft ? 330 + random() * 120 : 900 + random() * 260,
      y: depthToY(depth),
      dir: fromLeft ? 1 : -1,
      speed: 14 + random() * 26,
      phase: random() * Math.PI * 2,
      hooked: false,
      index,
    };
  }

  function resetFish() {
    state.fish = [];
    for (let i = 0; i < FISH_COUNT; i += 1) state.fish.push(spawnFish(i));
  }

  function resetDay() {
    state.dayTime = 0;
    state.dayCoins = 0;
    state.catches = 0;
    state.log = [];
    state.phase = PHASE_AIM;
    state.hooked = null;
    state.tension = 0;
    resetFish();
  }

  function startGame() {
    state.day = 1;
    state.coins = 0;
    state.rodIndex = 0;
    state.lureIndex = 0;
    state.ownedRods = [true, false, false];
    state.ownedLures = [true, false, false];
    resetDay();
  }

  function rod() { return RODS[state.rodIndex]; }
  function lure() { return LURES[state.lureIndex]; }

  function say(message, seconds = 2.4) {
    state.message = message;
    state.messageTimer = seconds;
  }

  function beginCharge() {
    if (state.phase !== PHASE_AIM) return;
    state.charging = true;
    state.charge = CAST.minPower;
    state.chargeDir = 1;
  }

  function releaseCast() {
    if (state.phase !== PHASE_AIM || !state.charging) return 0;
    state.charging = false;
    const power = state.charge;
    const reach = (CAST.minDist + (CAST.maxDist - CAST.minDist) * power) * (1 + rod().castBonus);
    const flightSeconds = 0.55 + power * 0.75;
    state.bobber.x = ANGLER.rodTipX;
    state.bobber.y = ANGLER.rodTipY;
    state.bobber.vx = reach / flightSeconds;
    state.bobber.vy = -CAST.flightBase * (0.55 + power * 0.5);
    state.bobber.inWater = false;
    state.phase = PHASE_FLIGHT;
    return 0; // the cast itself is silent here; main plays the whoosh on release
  }

  function landBobber() {
    const spot = SPOTS[state.spotIndex];
    const t = Math.min(1, Math.max(0, (state.bobber.x - 300) / 880));
    state.bobber.depth = spot.depthAt(t);
    state.bobber.sink = Math.min(120, state.bobber.depth * 11);
    state.bobber.inWater = true;
    state.phase = PHASE_WAIT;
    const wait = BITE.baseWaitMin + random() * (BITE.baseWaitMax - BITE.baseWaitMin);
    state.waitTimer = wait * (1 - lure().biteBonus);
    state.nibbles = 0;
    addRipple(state.bobber.x, FIELD.waterY);
    return EVENT_SPLASH;
  }

  function addRipple(x, y) {
    state.ripples.push({ x, y, age: 0, life: 1.4 });
    if (state.ripples.length > 24) state.ripples.shift();
  }

  function addSplash(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.splashes.push({ x: x + (random() - 0.5) * 30, y, vx: (random() - 0.5) * 130, vy: -60 - random() * 150, age: 0, life: 0.5 + random() * 0.4 });
    }
    if (state.splashes.length > 90) state.splashes.splice(0, state.splashes.length - 90);
  }

  /** Which species takes the bait: one cruising near the bobber's depth, weighted by rarity. */
  function chooseBiter() {
    const depth = state.bobber.depth;
    const near = state.fish.filter((f) => Math.abs(f.depth - depth) <= 1.7);
    if (near.length === 0) return null;
    const chosen = near[Math.floor(random() * near.length)];
    const rareBoost = lure().rareBonus;
    if (rareBoost > 0 && random() < rareBoost) {
      const rares = SPECIES.filter((s) => s.rarity <= 7 && Math.abs((s.depthMin + s.depthMax) / 2 - depth) <= 3.2);
      if (rares.length > 0) chosen.species = rares[Math.floor(random() * rares.length)];
    }
    return chosen;
  }

  function tryHook() {
    if (state.phase !== PHASE_BITE) return 0;
    const fish = state.hookedFish;
    if (!fish) { state.phase = PHASE_WAIT; return 0; }
    fish.hooked = true;
    const weight = fish.species.weightMin + random() * (fish.species.weightMax - fish.species.weightMin);
    state.hooked = {
      fish,
      weight,
      stamina: 100,
      distance: Math.max(46, state.bobber.x - ANGLER.x - 60),
      runTimer: 1 + random() * 1.6,
      running: false,
      leapTimer: 2.2 + random() * 2,
      leaping: 0,
    };
    state.tension = 30;
    state.overTension = 0;
    state.phase = PHASE_FIGHT;
    say(`${fish.species.name}! Keep the tension in the green — hold to reel, ease off when it runs.`);
    return EVENT_HOOKED;
  }

  function endFightLanded() {
    const h = state.hooked;
    const value = Math.max(1, Math.round(h.weight * h.fish.species.valuePerKg));
    const entry = { name: h.fish.species.name, weight: Math.round(h.weight * 10) / 10, value, day: state.day };
    state.log.push(entry);
    state.catches += 1;
    state.coins += value;
    state.dayCoins += value;
    state.lastCatch = entry;
    state.landedTimer = 2.0;
    state.phase = PHASE_LANDED;
    addSplash(ANGLER.x + 84, FIELD.waterY, 16);
    h.fish.hooked = false;
    state.fish[h.fish.index] = spawnFish(h.fish.index);
    state.hooked = null;
    state.tension = 0;
    say(`Landed! ${entry.name} — ${entry.weight.toFixed(1)} kg · ${value} coins. Catch #${state.catches} in the log.`);
    return EVENT_LANDED;
  }

  function endFightLost(snapped) {
    const h = state.hooked;
    if (h) {
      h.fish.hooked = false;
      state.fish[h.fish.index] = spawnFish(h.fish.index);
    }
    state.hooked = null;
    state.tension = 0;
    state.phase = PHASE_AIM;
    say(snapped ? 'The line snapped! Ease off before the tension hits the red.' : 'It shook the hook… watch the bobber, strike on the dip.');
    return snapped ? EVENT_SNAP : EVENT_ESCAPED;
  }

  function stepFish(dt) {
    for (const f of state.fish) {
      if (f.hooked) continue;
      f.phase += dt * 2.1;
      f.x += f.dir * f.speed * dt;
      f.y = depthToY(f.depth) + Math.sin(f.phase) * 5;
      if (f.x > 1230) { f.dir = -1; }
      if (f.x < 330) { f.dir = 1; }
      // In the wait phase one curious fish drifts toward the bobber.
      if (state.phase === PHASE_WAIT && state.hookedFish === f) {
        const targetX = state.bobber.x + 26;
        f.x += Math.sign(targetX - f.x) * Math.min(Math.abs(targetX - f.x), 42 * dt);
        f.y += ((FIELD.waterY + 30 + state.bobber.sink) - f.y) * dt * 1.6;
      }
    }
  }

  function stepFight(dt) {
    const h = state.hooked;
    if (!h) return 0;
    let events = 0;
    h.runTimer -= dt;
    if (h.runTimer <= 0) {
      h.running = !h.running;
      h.runTimer = h.running ? 0.7 + random() * 1.1 : 1.0 + random() * 1.8;
      if (h.running) addSplash(h.fish.x, FIELD.waterY + 6, 5);
    }
    h.leapTimer -= dt;
    if (h.leapTimer <= 0) { h.leaping = 0.55; h.leapTimer = 2.4 + random() * 2.6; addSplash(h.fish.x, FIELD.waterY, 10); }
    if (h.leaping > 0) h.leaping -= dt;

    const strength = h.fish.species.strength;
    if (state.reelHeld) {
      state.tension += (FIGHT.tensionRise * (h.running ? 1.5 : 0.9) * strength) * dt;
      h.distance -= FIGHT.reelSpeed * dt * (h.running ? 0.45 : 1);
      if (random() < dt * 7) events |= EVENT_REEL;
    } else {
      state.tension -= FIGHT.tensionFall * dt;
      if (h.running) h.distance += 16 * dt;
    }
    state.tension = Math.max(0, state.tension);
    const greenHigh = FIGHT.greenHigh + rod().greenBonus;
    const inGreen = state.tension >= FIGHT.greenLow && state.tension <= greenHigh;
    h.stamina -= (inGreen ? FIGHT.staminaDrainInGreen : FIGHT.staminaDrainOffGreen) * dt;
    if (h.stamina <= 0) h.distance -= 26 * dt;
    if (state.tension >= 100) {
      state.overTension += dt;
      if (state.overTension > FIGHT.snapSeconds) return endFightLost(true);
    } else state.overTension = 0;

    // The hooked fish rides at the end of the line: distance from the angler, leaping or deep.
    const leapLift = h.leaping > 0 ? Math.sin((0.55 - h.leaping) / 0.55 * Math.PI) * 74 : 0;
    h.fish.x = ANGLER.x + 92 + h.distance;
    h.fish.y = FIELD.waterY + 44 + Math.min(120, h.distance * 0.16) - leapLift;
    h.fish.dir = -1;
    if (h.distance <= 4) return endFightLanded() | events;
    return events;
  }

  function step(dt) {
    let events = 0;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    for (const r of state.ripples) r.age += dt;
    state.ripples = state.ripples.filter((r) => r.age < r.life);
    for (const p of state.splashes) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; }
    state.splashes = state.splashes.filter((p) => p.age < p.life);
    stepFish(dt);

    const playing = [PHASE_AIM, PHASE_FLIGHT, PHASE_WAIT, PHASE_BITE, PHASE_FIGHT, PHASE_LANDED].includes(state.phase);
    if (playing) {
      state.dayTime += dt;
      if (state.dayTime >= DAY_SECONDS) {
        state.phase = PHASE_SHOP;
        events |= EVENT_DAY_END;
        return events;
      }
    }

    if (state.phase === PHASE_AIM && state.charging) {
      state.charge += state.chargeDir * CAST.chargeRate * dt;
      if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
      if (state.charge <= CAST.minPower) { state.charge = CAST.minPower; state.chargeDir = 1; }
    } else if (state.phase === PHASE_FLIGHT) {
      const b = state.bobber;
      b.vy += CAST.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= FIELD.waterY && b.vy > 0) {
        b.y = FIELD.waterY;
        events |= landBobber();
      }
      if (b.x > FIELD.width - 12) { b.x = FIELD.width - 12; events |= landBobber(); }
    } else if (state.phase === PHASE_WAIT) {
      state.waitTimer -= dt;
      if (state.waitTimer <= 0) {
        const biter = chooseBiter();
        if (biter === null) {
          state.waitTimer = 1.4;
        } else {
          state.hookedFish = biter;
          state.phase = PHASE_BITE;
          state.biteTimer = BITE.windowSeconds;
          state.nibbles += 1;
          addRipple(state.bobber.x, FIELD.waterY);
          events |= EVENT_BITE;
        }
      }
    } else if (state.phase === PHASE_BITE) {
      state.biteTimer -= dt;
      if (state.biteTimer <= 0) {
        if (state.hookedFish) state.fish[state.hookedFish.index] = spawnFish(state.hookedFish.index);
        state.hookedFish = null;
        state.phase = PHASE_WAIT;
        state.waitTimer = 1.8 + random() * 2.4;
        say('Too slow — it stole the bait. Wait for the next dip.');
        events |= EVENT_ESCAPED;
      }
    } else if (state.phase === PHASE_FIGHT) {
      events |= stepFight(dt);
    } else if (state.phase === PHASE_LANDED) {
      state.landedTimer -= dt;
      if (state.landedTimer <= 0) state.phase = PHASE_AIM;
    }
    return events;
  }

  function buyRod(index) {
    const item = RODS[index];
    if (!item) return false;
    if (state.ownedRods[index]) { state.rodIndex = index; return true; }
    if (state.coins < item.price) return false;
    state.coins -= item.price;
    state.ownedRods[index] = true;
    state.rodIndex = index;
    return true;
  }

  function buyLure(index) {
    const item = LURES[index];
    if (!item) return false;
    if (state.ownedLures[index]) { state.lureIndex = index; return true; }
    if (state.coins < item.price) return false;
    state.coins -= item.price;
    state.ownedLures[index] = true;
    state.lureIndex = index;
    return true;
  }

  function nextDay() {
    state.day += 1;
    resetDay();
  }

  function setSpot(index) {
    if (index < 0 || index >= SPOTS.length) return;
    if (state.phase !== PHASE_AIM) return;
    state.spotIndex = index;
  }

  function cancelCast() {
    if (state.phase === PHASE_WAIT || state.phase === PHASE_BITE) {
      state.hookedFish = null;
      state.phase = PHASE_AIM;
    }
  }

  resetFish();
  return { state, startGame, resetDay, beginCharge, releaseCast, tryHook, buyRod, buyLure, nextDay, setSpot, cancelCast, step };
}
