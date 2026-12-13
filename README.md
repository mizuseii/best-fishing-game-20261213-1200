# Lantern Tide — 5 spots, 24 species, 6 rods, 5 baits, 4 dayparts

![license: MIT](https://img.shields.io/badge/license-MIT-green)
![make.fun entry](https://img.shields.io/badge/make.fun-fishing%20game-blue)
![javascript](https://img.shields.io/badge/javascript-ES%20modules-yellow)

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/mizuseii/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/mizuseii/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Entered in the [make.fun best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).

A complete fishing game that plays offline in a desktop browser from its
own static files. Aim, cast, and **read the bobber** — nibbles lie, real
bites drag it under. Fight the fish on a tension line that snaps if you
bully it, fill the catch log, sell the creel, unlock deeper water, and
chase the legend called Old Lantern.

## How to play

Open `game/index.html` in desktop Chrome (or serve the folder with any
static server). No build, no network, no assets — art is canvas-painted
and every sound is synthesised with WebAudio.

- **Aim & cast** — mouse aims, `1/2/3` picks the depth layer
  (shallow/mid/deep; species live in layers), hold **SPACE** or the mouse
  to charge the cast, release on the gold tick for a perfect cast.
  Farther casts reach warier, rarer fish.
- **Read the bite** — small dips with a soft tick are nibbles; pressing
  then scares the fish (three scares lose the bait). A real bite drags
  the bobber under with a red ring and a ping: press **SPACE / click**
  inside the shrinking ring to set the hook.
- **Fight on tension** — hold to reel, release when the fish runs or
  jumps. Tension in the red snaps the line; a slack line shakes the hook
  free. Fish stamina drains under load, so long fights get easier.
- **The day's worth** — every catch is counted in the right-rail log
  with species, weight and price, next to the day total. Sell the creel
  in the shop for better rods, bait and new spots, and fill the daily
  harbour order for bonus coins.
- **Time & place** — the clock runs 05:00–23:00 through dawn, day, dusk
  and night; species feed in their own dayparts and glowing bait owns
  the night. `⏩ +1h` waits for dusk. `Q` swaps rod, `E` bait, `B` shop,
  `L` species log, `G` spots, `P` pause, `M` mute, `R` reel in early.

## The systems (all numbers are true in the code)

- **5 spots** — Lantern Dock and Reed Shallows open from day one;
  Mangrove Bend (180 coins), Deep Channel (450) and Lighthouse Rocks
  (950) unlock forever. Each has its own species pool, depth, bite rate,
  rare-fish boost and scenery.
- **24 species** — from the 40-gram Ember Minnow to the 22 kg legendary
  Old Lantern, across common / uncommon / rare / epic / legendary, each
  with its own body shape, colours, pattern, weight range, price, spot
  and daypart affinity, preferred depth and fight strength. The species
  log tracks all 24 with counts and best weights.
- **6 rods** — Driftwood to Lanternkeeper: cast distance 14→38 m,
  tension cap and reel speed climb with price.
- **5 baits** — bread crumb (free) to moon moth; one spent per cast,
  each attracting different rarities and depths, two glowing for night.
- **4 dayparts** — dawn/day/dusk/night with interpolated sky, water and
  light, different feeding species and bite rates, sun and moon arcs,
  and a day-end summary before the next dawn.

Progress (coins, rods, spots, species log) saves to `localStorage`.

## Source layout

One clear job per file under `game/js/`:

| File | Job |
| --- | --- |
| `data-species.js` | the 24 fish: rarity, weight, price, habitat, look |
| `data-spots-gear.js` | 5 spots, 6 rods, 5 baits, 4 dayparts |
| `state-day.js` | game state, day clock, harbour order, creel economy, save |
| `fishing-cast-bite.js` | aim, power cast, nibble-vs-bite reading, hook window |
| `fishing-reel-fight.js` | tension, fish moods, stamina, snap/slack/catch |
| `render-sky-water.js` | palettes by hour, sky, scenery, water, underwater |
| `render-fish-angler.js` | species painter, angler, rod bend, line, fight HUD |
| `ui-panels-shop-log.js` | top bar, catch-log rail, shop/log/spots/help panels |
| `audio-synth.js` | WebAudio cast/plop/bite/reel/catch + ambience |
| `input-controls.js` | keyboard and mouse verbs |
| `main.js` | boot, frame loop, `?demo=cover\|menu\|shop\|log` staging |

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
