// Lanternfin Bay — boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens: title, play, paused
// and the dusk shop. One held verb does the fishing: hold to charge a cast, press on the
// bite's dip to strike, hold to reel in the fight — clicks work the spot tabs and shop.
//
// ?seed=N fixes the lake's luck. ?shot=fight|shop|bite|cast (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BITE, EVENT_DAY_END, EVENT_HOOKED, EVENT_LANDED, EVENT_REEL, EVENT_SNAP, PHASE_SHOP, PHASE_TITLE } from './world.js';
import { ACTION_CANCEL, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SPOT_1, ACTION_SPOT_2, ACTION_SPOT_3, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best day then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wasHeld = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.startGame();
    screen = SCREEN_PLAY;
    announce('Day 1 on Lanternfin Bay. Hold to charge your cast.');
  }

  function react(events) {
    if (events & EVENT_BITE) { audio.bite(); announce('A bite! Strike now!'); }
    if (events & EVENT_HOOKED) announce('Hooked! Fight it home.');
    if (events & EVENT_SNAP) audio.snap();
    if (events & EVENT_REEL) audio.reelTick();
    if (events & EVENT_LANDED) {
      audio.landed();
      audio.coin();
      const c = world.state.lastCatch;
      if (c) announce(`Caught ${c.name}, ${c.weight.toFixed(1)} kilograms, worth ${c.value} coins.`);
    }
    if (events & EVENT_DAY_END) {
      screen = SCREEN_SHOP;
      const s = world.state;
      if (s.dayCoins > best) { best = s.dayCoins; saveBest(best); }
      announce(`Day ${s.day} over. ${s.catches} catches worth ${s.dayCoins} coins. The tackle shop is open.`);
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE) { startGame(); continue; }
      for (const region of renderer.hitRegions) {
        if (click.x < region.x || click.x > region.x + region.w || click.y < region.y || click.y > region.y + region.h) continue;
        if (region.action === 'spot') world.setSpot(region.index);
        else if (region.action === 'rod') { if (world.buyRod(region.index)) audio.buy(); }
        else if (region.action === 'lure') { if (world.buyLure(region.index)) audio.buy(); }
        else if (region.action === 'nextday') {
          world.nextDay();
          screen = SCREEN_PLAY;
          announce(`Day ${world.state.day}. The lake is waiting.`);
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    if (actions & ACTION_SPOT_1) world.setSpot(0);
    if (actions & ACTION_SPOT_2) world.setSpot(1);
    if (actions & ACTION_SPOT_3) world.setSpot(2);
    if (actions & ACTION_CANCEL) world.cancelCast();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
  }

  function handleHold() {
    const edge = input.takeHoldEdge(wasHeld);
    wasHeld = input.holding();
    world.state.reelHeld = wasHeld && screen === SCREEN_PLAY;
    if (screen !== SCREEN_PLAY) return;
    if (edge === 'down') {
      audio.unlock();
      if (world.state.phase === 'aim') { world.beginCharge(); audio.cast(); }
      else if (world.state.phase === 'bite') react(world.tryHook());
    } else if (edge === 'up') {
      if (world.state.phase === 'aim' && world.state.charging) {
        world.releaseCast();
        audio.cast();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    handleHold();
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        react(world.step(STEP));
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY && screen !== SCREEN_TITLE) { accumulator = 0; break; }
      }
    } else {
      accumulator = 0;
    }
    const drawScreen = screen === SCREEN_TITLE ? SCREEN_TITLE : screen === SCREEN_SHOP ? SCREEN_SHOP : screen === SCREEN_PAUSED ? SCREEN_PAUSED : SCREEN_PLAY;
    if (world.state.phase === PHASE_TITLE && screen !== SCREEN_TITLE) { /* world title only before start */ }
    renderer.draw(world.state, drawScreen);
    // Exposed for the playtest harness: the live world, read-only in spirit.
    window.__lanternfinLive = world.state;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lanternfin Bay. Press Space or click to fish.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
