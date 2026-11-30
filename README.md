# Emberfall Vale — a survival game

One wanderer, one vale, every night a test. Gather wood, stone, fibre and
berries by day, build a campfire before dark, and survive the wolves that
hunt after nightfall. Eat to stay alive. How many days can you last?

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play in a desktop browser. No network requests,
no build step, no libraries — canvas 2D and synthesised WebAudio only.

- **WASD / arrows** — move (Shift to hurry)
- **Click** — gather, fight, and build: the click hits what is in reach, and
  places the selected building on open ground
- **1 / 2 / 3** — select Campfire (5 wood, 3 stone), Wooden Wall (4 wood),
  Torch (2 wood, 1 fibre)
- **Q** — eat a berry, **F** — eat meat
- **P** — pause, **M** — mute

## The rules

- A day lasts 150 seconds: dawn, day, dusk, then night. Wolves arrive a few
  seconds after nightfall — more of them every night.
- Hunger drains steadily; at zero, health drains instead. Berries and meat
  restore hunger. A lit campfire slowly heals you while you stay fed, and
  wolves keep their distance from its light.
- Trees give wood, rocks give stone, flax gives fibre, berry bushes give
  berries and grow back. Wolves drop meat when slain.
- Walls block wolves. Torches push the dark back.

## Files

- `game/src/main.js` — the loop, screens, and input wiring
- `game/src/world.js` — the world and its rules (pure simulation)
- `game/src/render.js` — everything seen: terrain, light, HUD
- `game/src/config.js` — every tuning number in one place
- `game/src/shots.js` — the staged screenshot scenes (`?shot=…`)
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code

## Screenshots

The four screenshots are staged by the game itself: `?shot=start|gather|
build|night&seed=7` plays the real rules forward from a fresh world and draws
one frame, so the same seed always gives the same frame.
