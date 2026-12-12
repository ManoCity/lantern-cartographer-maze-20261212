// Deterministic screenshot staging: ?shot=cover|title|deep|won&seed=N
// puts the real game into a real mid-run state — the player is walked
// along true maze paths, the map inks exactly where the lantern went,
// seals are gathered by standing on them. Nothing is composited.

import { findPath } from "./maze.js";

function walkAlong(state, path, revealRadius = 2) {
  if (!path) return;
  for (const [x, y] of path) {
    state.player.x = x + 0.5;
    state.player.y = y + 0.5;
    state.steps += 1;
    for (let dy = -revealRadius; dy <= revealRadius; dy++) {
      for (let dx = -revealRadius; dx <= revealRadius; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows) {
          state.visited.add(ny * state.maze.cols + nx);
        }
      }
    }
    for (const seal of state.seals) {
      if (!seal.taken && seal.x === x && seal.y === y) seal.taken = true;
    }
  }
}

function routeTo(state, targetX, targetY) {
  const fromX = Math.floor(state.player.x);
  const fromY = Math.floor(state.player.y);
  walkAlong(state, findPath(state.maze, fromX, fromY, targetX, targetY));
}

export function applyShot(state, mode) {
  state.phase = "playing";
  if (mode === "title") {
    // A short stroll so the title floats over a maze already being inked.
    const seal = state.seals[0];
    if (seal) routeTo(state, seal.x, seal.y);
    routeTo(state, Math.floor(state.maze.cols / 2), Math.floor(state.maze.rows / 2));
    state.time = 38.4;
    state.phase = "title";
    return;
  }
  if (mode === "cover") {
    // Mid-run: two seals gathered, map half inked, and the chained
    // exit gate in view so its beacon reads on the cover.
    for (const seal of state.seals.slice(0, 2)) routeTo(state, seal.x, seal.y);
    const towardExit = findPath(
      state.maze,
      Math.floor(state.player.x),
      Math.floor(state.player.y),
      state.exit[0],
      state.exit[1],
    );
    if (towardExit && towardExit.length > 7) {
      walkAlong(state, towardExit.slice(0, towardExit.length - 4));
    } else {
      routeTo(state, Math.floor(state.maze.cols * 0.62), Math.floor(state.maze.rows * 0.55));
    }
    // Chalk crosses the player dropped at junctions on the way: pick
    // walked floor cells a quarter and a half along the inked map.
    const walked = [...state.visited].filter((i) => state.maze.grid[i] === 0);
    for (const fraction of [0.22, 0.48]) {
      const cell = walked[Math.floor(walked.length * fraction)];
      if (cell !== undefined) state.chalk.add(cell);
    }
    state.time = 74.6;
    state.message = "Two seals gathered — one chain remains";
    state.messageUntil = performance.now() / 1000 + 999;
    return;
  }
  if (mode === "deep") {
    // Every seal gathered, gate open, sprinting the last corridors.
    for (const seal of state.seals) routeTo(state, seal.x, seal.y);
    state.gateOpen = true;
    const nearExit = findPath(
      state.maze,
      Math.floor(state.player.x),
      Math.floor(state.player.y),
      state.exit[0],
      state.exit[1],
    );
    if (nearExit && nearExit.length > 6) walkAlong(state, nearExit.slice(0, nearExit.length - 5));
    state.time = 121.3;
    state.runs = 2;
    state.message = "The gate stands open — run!";
    state.messageUntil = performance.now() / 1000 + 999;
    return;
  }
  if (mode === "deep3") {
    // The Clockwork Deep: three of four seals in hand, violet stone,
    // wisps patrolling the inked corridors, one chain left.
    for (const seal of state.seals.slice(0, 3)) routeTo(state, seal.x, seal.y);
    const last = state.seals[state.seals.length - 1];
    if (last) {
      const towardLast = findPath(
        state.maze,
        Math.floor(state.player.x),
        Math.floor(state.player.y),
        last.x,
        last.y,
      );
      if (towardLast && towardLast.length > 8) {
        walkAlong(state, towardLast.slice(0, towardLast.length - 5));
      }
    }
    const walked = [...state.visited].filter((i) => state.maze.grid[i] === 0);
    for (const fraction of [0.3, 0.55, 0.8]) {
      const cell = walked[Math.floor(walked.length * fraction)];
      if (cell !== undefined) state.chalk.add(cell);
    }
    state.time = 168.4;
    state.runs = 3;
    state.message = "One seal left in the clockwork dark";
    state.messageUntil = performance.now() / 1000 + 999;
    return;
  }
  if (mode === "won") {
    for (const seal of state.seals) routeTo(state, seal.x, seal.y);
    state.gateOpen = true;
    routeTo(state, state.exit[0], state.exit[1]);
    state.time = 96.8;
    state.phase = "won";
  }
}
