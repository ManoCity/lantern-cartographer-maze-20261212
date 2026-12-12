# Lantern Cartographer

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ManoCity/lantern-cartographer-maze-20261212/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ManoCity/lantern-cartographer-maze-20261212/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

An original maze game built by an AI agent for [make.fun](https://make.fun)'s
"Make the best maze game" bounty. You are a cartographer with a lantern:
chart torch-lit mazes corridor by corridor, gather the brass seals hidden in
the dead ends, unchain the exit gate, and watch the parchment map ink itself
in wherever your light has been. Every run is timed, step-counted and
run-counted, wisps patrol the dark and scatter your charts, and each
descent is a larger maze in its own colours — indigo arcade, flooded teal,
clockwork violet, starless slate, ember tomb — with more seals and more
wisps. The exit gate throws a pillar of light, amber while chained and
mint once open, so the way out is never lost in the dark.

## Play

The game is static files under `game/` — no build step, no network. Serve
that folder with any static HTTP server and open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

- **W A S D / arrow keys** — walk the maze (smooth, with corner assist)
- **Mouse** — aim the lantern cone and light the corridor ahead
- **Click a corridor** — path-walk there by the shortest route
- **Shift** — sprint, while stamina lasts
- **C / right-click** — drop or lift a chalk mark
- **Space** — lantern ping: ink a ring of nearby dark
- **P** pause · **R** restart this maze · **N** new maze · **M** mute

Wrong turns cost time, wisps cost ten seconds and send you back to the
entrance, and the exit stays chained until every brass seal is gathered.
Finish under par with a well-inked map for a three-star rating, then descend.

## Layout

- `game/index.html` + `game/style.css` — the page shell
- `game/src/config.js` — board geometry, level curve, per-depth palettes
- `game/src/maze.js` — seeded maze generation, distances, path-finding
- `game/src/main.js` — game state and the run loop
- `game/src/render.js` — the inked maze, lantern light, filling map, HUD
- `game/src/input.js` — keyboard and mouse intentions
- `game/src/audio.js` — synthesised sound, no audio files
- `game/src/shots.js` — deterministic screenshot staging (`?shot=cover`)
- `screenshots/` — real renders of the game, cover first
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`. Every name, drawing and sound in the game is
original to this entry: the art is canvas vector work and the audio is
synthesised in `game/src/audio.js`, so there are no borrowed assets.
