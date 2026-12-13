[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/abet-muse/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/abet-muse/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

# LANTERNFIN BAY — a golden-hour fishing game

An original 2D canvas fishing game for make.fun's "Make the best fishing game" bounty.
One dock, one rod, and a lake that changes with the light: fish the shallows at dawn,
the reed bed at golden hour, and the deep channel at dusk, where the lanternfish glows.

## How to play

- **One held verb does the fishing.** Hold **SPACE** or the **mouse button** to charge a
  cast and release to throw; press it the moment the bobber dips to strike; hold it to
  reel in the fight — and ease off when the fish runs and the line reddens, or it snaps.
- **Spots matter (keys 1/2/3 or the tabs).** The Shallows, the Reed Bed and the Deep
  Channel put your bait at different depths, and each of the 8 original species cruises
  its own band: Puddle Sunperch and Reed Darters close in, Lantern Koi and Copperback
  Bream mid-water, Moonlit Eels, Stormray Skate, Gilded Amberjack and the rare Abyss
  Lanternfish down deep. Depth ticks run down the right edge of the water.
- **Reading, not mashing.** A bite is telegraphed — ripples, a dipping bobber, a red "!"
  and a shrinking strike bar. In the fight, the rod bends and the line straightens,
  flushes and trembles with tension; stamina drains fastest inside the green zone.
- **Every catch counts.** A landed fish is weighed, priced by species, splashed onto the
  dock and written into the catch log with a running CATCHES counter and coin purse.
- **Dusk opens the log & tackle shop.** The day's log lists each catch with its weight
  and value and the DAY'S WORTH total; coins buy the Bamboo Pro and Carbon Lantern rods
  (farther casts, wider green zone) and the Glow Worm and Lantern lures (faster bites,
  rare fish notice the light) — then the next day begins.
- Sound is a tiny WebAudio synth (cast, splash, bite chime, reel clicks, snap, coin
  arpeggio) — no audio files, silent until your first key press or click.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the vendored library.
- `game/src/config.js` — species, spots, gear, tuning and palette.
- `game/src/world.js` — the fishing simulation: cast, bite, fight, catch log, shop, day.
- `game/src/render.js` — canvas drawing: sky and water, species silhouettes, the line.
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`, `game/src/shots.js`,
  `game/src/main.js` — input, synth sound, seeded luck, screenshot scenes, the loop.

Play it locally with `node serve.ts`, then open http://localhost:8080.
