// Lantern Cartographer — game state and the run loop.
// Walk with WASD, aim the lantern with the mouse, click a corridor to
// path-walk, gather the brass seals, unchain the exit, beat the par.

import { PLAYER, VIEW, WISP, levelSpec } from "./config.js";
import { generateMaze, isFloor, layoutRun, findPath } from "./maze.js";
import { seedFromQuery, makeRng } from "./random.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { boardGeometry, render, buttonRect } from "./render.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const sound = new SoundBank();
const params = new URLSearchParams(window.location.search);
const baseSeed = seedFromQuery(window.location.search);

let state = null;
let runCount = 0;   // every run this session, counted beside its time

function loadBest() {
  try {
    return Number.parseInt(window.localStorage.getItem("lantern-cartographer-best") || "0", 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(level) {
  try {
    if (level > loadBest()) window.localStorage.setItem("lantern-cartographer-best", String(level));
  } catch {
    // Storage may be unavailable; the run still counts.
  }
}

function newRun(level, seed, phase = "playing") {
  runCount += 1;
  const spec = levelSpec(level);
  const maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  const layout = layoutRun(maze, seed, spec.seals, spec.wisps);
  const rng = makeRng(seed ^ 0x77c1);
  const wisps = [];
  for (let i = 0; i < spec.wisps; i++) {
    const anchor = layout.anchors[i * 2] || layout.exit;
    wisps.push({
      x: anchor[0] + 0.5,
      y: anchor[1] + 0.5,
      home: anchor,
      path: null,
      pathIndex: 0,
      phase: rng() * Math.PI * 2,
      retargetAt: 0,
    });
  }
  state = {
    phase,
    level,
    spec,
    maze,
    seed,
    start: layout.start,
    exit: layout.exit,
    seals: layout.seals.map(([x, y]) => ({ x, y, taken: false })),
    wisps,
    player: {
      x: layout.start[0] + 0.5,
      y: layout.start[1] + 0.5,
      face: 0,
      moving: false,
      stamina: PLAYER.staminaMax,
      stepPhase: 0,
      lastCell: layout.start[1] * spec.cols + layout.start[0],
      stepDistance: 0,
    },
    visited: new Set(),
    chalk: new Set(),
    clickPath: null,
    aimAngle: -0.5,
    time: 0,
    steps: 0,
    runs: runCount,
    catches: 0,
    pings: 0,
    ping: 0,
    pingReadyAt: 0,
    gateOpen: false,
    explored: 0,
    score: 0,
    rating: "",
    message: "",
    messageUntil: 0,
    particles: [],
    best: loadBest(),
    invulnerableUntil: 0,
    lockedAt: 0,
  };
  revealAroundPlayer(2);
  updateExplored();
  announce(`Depth ${level}: ${spec.name}. Find ${spec.seals} brass seals to unchain the exit.`);
  return state;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  announce(text);
}

function revealAroundPlayer(radius) {
  const cx = Math.floor(state.player.x);
  const cy = Math.floor(state.player.y);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.hypot(dx, dy) > radius + 0.4) continue;
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows) {
        state.visited.add(ny * state.maze.cols + nx);
      }
    }
  }
}

function updateExplored() {
  let floors = 0;
  let seen = 0;
  for (let i = 0; i < state.maze.grid.length; i++) {
    if (state.maze.grid[i] === 0) {
      floors++;
      if (state.visited.has(i)) seen++;
    }
  }
  state.explored = floors ? seen / floors : 0;
}

function computeScore() {
  const sealPoints = state.seals.filter((s) => s.taken).length * 300;
  const mapPoints = Math.round(state.explored * 500);
  const timePoints = Math.max(0, Math.round((state.spec.par * 1.6 - state.time) * 4));
  const stepPoints = Math.max(0, 400 - state.steps);
  state.score = sealPoints + mapPoints + timePoints + stepPoints - state.catches * 150;
  if (state.score < 0) state.score = 0;
  return state.score;
}

function ratingFor() {
  const ratio = state.time / state.spec.par;
  if (ratio <= 0.75 && state.catches === 0) return "★★★ Master Cartographer";
  if (ratio <= 1.05) return "★★☆ Seasoned Surveyor";
  if (ratio <= 1.5) return "★☆☆ Lantern Bearer";
  return "☆☆☆ Still Charting";
}

function burst(x, y, color, count = 22) {
  const { tile, ox, oy } = boardGeometry(state.maze);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    state.particles.push({
      x: ox + x * tile,
      y: oy + y * tile,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: 0.7 + Math.random() * 0.6,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function collides(x, y) {
  const r = PLAYER.radius;
  const corners = [
    [x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r],
    [x, y - r], [x, y + r], [x - r, y], [x + r, y],
  ];
  return corners.some(([cx, cy]) => !isFloor(state.maze, Math.floor(cx), Math.floor(cy)));
}

function movePlayer(dt, direction, sprinting) {
  const player = state.player;
  const wantSprint = sprinting && player.stamina > 1;
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);

  const dx = direction.x * speed * dt;
  const dy = direction.y * speed * dt;
  const beforeX = player.x;
  const beforeY = player.y;
  if (!collides(player.x + dx, player.y)) player.x += dx;
  if (!collides(player.x, player.y + dy)) player.y += dy;
  // Corner assist: slide along the wall toward the corridor centre.
  if (player.x === beforeX && dx !== 0) {
    const centreY = Math.floor(player.y) + 0.5;
    const nudge = Math.sign(centreY - player.y) * Math.min(Math.abs(centreY - player.y), speed * dt * 0.8);
    if (nudge && !collides(player.x, player.y + nudge)) player.y += nudge;
  }
  if (player.y === beforeY && dy !== 0) {
    const centreX = Math.floor(player.x) + 0.5;
    const nudge = Math.sign(centreX - player.x) * Math.min(Math.abs(centreX - player.x), speed * dt * 0.8);
    if (nudge && !collides(player.x + nudge, player.y)) player.x += nudge;
  }
  const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.moving = moved > 0.0001;
  if (player.moving) {
    player.face = Math.atan2(direction.y, direction.x);
    player.stepPhase += moved * 5.2;
    player.stepDistance += moved;
    if (player.stepDistance > 0.52) {
      player.stepDistance = 0;
      sound.step(wantSprint);
      // Dust kicks up off the parchment with every counted step.
      const { tile, ox, oy } = boardGeometry(state.maze);
      for (let i = 0; i < 3; i++) {
        state.particles.push({
          x: ox + player.x * tile + (Math.random() - 0.5) * tile * 0.4,
          y: oy + (player.y + 0.32) * tile,
          vx: (Math.random() - 0.5) * 26 - direction.x * 18,
          vy: -12 - Math.random() * 22,
          life: 0.45 + Math.random() * 0.3,
          size: 1.6 + Math.random() * 2.2,
          color: "#e8d5a8",
        });
      }
    }
    const cell = Math.floor(player.y) * state.maze.cols + Math.floor(player.x);
    if (cell !== player.lastCell) {
      player.lastCell = cell;
      state.steps += 1;
    }
  }
}

function followClickPath(dt, sprinting) {
  if (!state.clickPath || state.clickPath.length === 0) return false;
  const [tx, ty] = state.clickPath[0];
  const targetX = tx + 0.5;
  const targetY = ty + 0.5;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.09) {
    state.clickPath.shift();
    return state.clickPath.length > 0;
  }
  movePlayer(dt, { x: dx / dist, y: dy / dist }, sprinting);
  return true;
}

function updateWisps(dt, now) {
  const rng = Math.random;
  for (const wisp of state.wisps) {
    if (!wisp.path || wisp.pathIndex >= wisp.path.length || now > wisp.retargetAt) {
      // Patrol between far anchors; drift toward the player when close,
      // so a wrong turn near a wisp genuinely costs something.
      const playerDist = Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y);
      let target;
      if (playerDist < 5.5 && state.phase === "playing") {
        target = [Math.floor(state.player.x), Math.floor(state.player.y)];
      } else {
        target = wisp.home;
        if (Math.hypot(wisp.x - (target[0] + 0.5), wisp.y - (target[1] + 0.5)) < 1) {
          // Reached home: pick a new patrol end somewhere in the dark.
          target = [
            1 + Math.floor(rng() * (state.maze.cols - 2)),
            1 + Math.floor(rng() * (state.maze.rows - 2)),
          ];
          if (!isFloor(state.maze, target[0], target[1])) target = wisp.home;
          else wisp.home = target;
        }
      }
      wisp.path = findPath(state.maze, Math.floor(wisp.x), Math.floor(wisp.y), target[0], target[1]);
      wisp.pathIndex = wisp.path && wisp.path.length > 1 ? 1 : 0;
      wisp.retargetAt = now + 2.4;
    }
    if (wisp.path && wisp.pathIndex < wisp.path.length) {
      const [tx, ty] = wisp.path[wisp.pathIndex];
      const dx = tx + 0.5 - wisp.x;
      const dy = ty + 0.5 - wisp.y;
      const dist = Math.hypot(dx, dy);
      const step = WISP.speed * dt;
      if (dist <= step) {
        wisp.x = tx + 0.5;
        wisp.y = ty + 0.5;
        wisp.pathIndex += 1;
      } else {
        wisp.x += (dx / dist) * step;
        wisp.y += (dy / dist) * step;
      }
    }
    if (
      state.phase === "playing" &&
      now > state.invulnerableUntil &&
      Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y) < WISP.catchDistance
    ) {
      state.catches += 1;
      state.time += WISP.timePenalty;
      state.invulnerableUntil = now + 2.5;
      state.player.x = state.start[0] + 0.5;
      state.player.y = state.start[1] + 0.5;
      state.clickPath = null;
      burst(state.player.x, state.player.y, "#8fd8ff", 30);
      sound.wispTouch();
      say(`A wisp scattered your charts! +${WISP.timePenalty}s, back to the entrance`);
    }
  }
}

function checkPickups(now) {
  const px = Math.floor(state.player.x);
  const py = Math.floor(state.player.y);
  for (const seal of state.seals) {
    if (!seal.taken && seal.x === px && seal.y === py) {
      seal.taken = true;
      const gathered = state.seals.filter((s) => s.taken).length;
      burst(seal.x + 0.5, seal.y + 0.5, "#ffd97a", 34);
      sound.seal(gathered - 1);
      if (gathered === state.seals.length) {
        state.gateOpen = true;
        // The chains fall wherever the gate stands: a mint burst at
        // the exit answers the brass burst at the last seal.
        burst(state.exit[0] + 0.5, state.exit[1] + 0.5, "#7bf1d3", 46);
        sound.gateOpen();
        say("Every seal gathered — the exit gate stands open!", 3.4);
      } else {
        say(`Brass seal ${gathered} of ${state.seals.length} gathered`);
      }
    }
  }
  if (px === state.exit[0] && py === state.exit[1]) {
    if (state.gateOpen) {
      state.phase = "won";
      state.rating = ratingFor();
      computeScore();
      saveBest(state.level);
      state.best = loadBest();
      burst(state.exit[0] + 0.5, state.exit[1] + 0.5, "#7bf1d3", 60);
      sound.win();
      announce(`Depth ${state.level} charted in ${Math.round(state.time)} seconds and ${state.steps} steps.`);
    } else if (now - state.lockedAt > 1.6) {
      state.lockedAt = now;
      const remaining = state.seals.filter((s) => !s.taken).length;
      sound.locked();
      say(`Chained shut — ${remaining} seal${remaining === 1 ? "" : "s"} still hidden in the dark`);
    }
  }
}

function update(dt, now) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.ping > 0) state.ping = Math.max(0, state.ping - dt * 0.85);
  if (state.phase !== "playing") return;

  state.time += dt;
  const direction = input.direction();
  if (direction) {
    state.clickPath = null;
    movePlayer(dt, direction, input.sprinting);
  } else if (!followClickPath(dt, input.sprinting)) {
    state.player.moving = false;
    state.player.stamina = Math.min(PLAYER.staminaMax, state.player.stamina + PLAYER.staminaRegen * dt);
  }

  // Aim the lantern at the mouse, in board coordinates.
  const { tile, ox, oy } = boardGeometry(state.maze);
  const mouseTileX = (input.mouse.x - ox) / tile;
  const mouseTileY = (input.mouse.y - oy) / tile;
  if (Math.hypot(mouseTileX - state.player.x, mouseTileY - state.player.y) > 0.4) {
    state.aimAngle = Math.atan2(mouseTileY - state.player.y, mouseTileX - state.player.x);
  }

  revealAroundPlayer(2);
  updateExplored();
  updateWisps(dt, now);
  checkPickups(now);
  computeScore();
}

function startLevel(level, seed) {
  newRun(level, seed, "playing");
  say(`Depth ${level} — ${state.spec.name}. Find ${state.spec.seals} brass seals`, 3);
}

function handleKey(code) {
  sound.wake();
  if (code === "KeyM") {
    say(sound.toggleMute() ? "Sound off" : "Sound on", 1.4);
    return;
  }
  if (state.phase === "title" && (code === "Enter" || code === "Space")) {
    startLevel(state.level, state.seed);
    return;
  }
  if (state.phase === "won" && (code === "Enter" || code === "Space")) {
    startLevel(state.level + 1, (baseSeed + state.level * 7919) >>> 0);
    return;
  }
  if (code === "KeyP" || code === "Escape") {
    if (state.phase === "playing") state.phase = "paused";
    else if (state.phase === "paused") state.phase = "playing";
    return;
  }
  if (code === "KeyR") {
    startLevel(state.level, state.seed);
    return;
  }
  if (code === "KeyN") {
    startLevel(state.level, (Math.random() * 2147483647) >>> 0);
    return;
  }
  if (state.phase !== "playing") return;
  if (code === "KeyC") dropChalk();
  if (code === "Space") {
    const now = performance.now() / 1000;
    if (now >= state.pingReadyAt) {
      state.ping = 1;
      state.pings += 1;
      state.pingReadyAt = now + 4;
      revealAroundPlayer(5);
      updateExplored();
      sound.ping();
      say("Lantern ping — the nearby dark takes ink", 1.6);
    }
  }
}

function dropChalk() {
  const cell = Math.floor(state.player.y) * state.maze.cols + Math.floor(state.player.x);
  if (state.chalk.has(cell)) state.chalk.delete(cell);
  else state.chalk.add(cell);
  sound.chalk();
}

function handlePointer(x, y, button) {
  sound.wake();
  if (state.phase !== "playing") {
    const rect = buttonRect(state);
    if (rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      if (state.phase === "title") startLevel(state.level, state.seed);
      else if (state.phase === "paused") state.phase = "playing";
      else if (state.phase === "won") startLevel(state.level + 1, (baseSeed + state.level * 7919) >>> 0);
    }
    return;
  }
  if (button === 2) {
    dropChalk();
    return;
  }
  const { tile, ox, oy } = boardGeometry(state.maze);
  const cellX = Math.floor((x - ox) / tile);
  const cellY = Math.floor((y - oy) / tile);
  if (!isFloor(state.maze, cellX, cellY)) return;
  const path = findPath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), cellX, cellY);
  if (path && path.length > 1) {
    state.clickPath = path.slice(1);
    say("Charted a route — walking it now", 1.4);
  }
}

const input = new Input(canvas, VIEW, { onKey: handleKey, onPointer: handlePointer });

const shotMode = params.get("shot");
const startLevelNumber = Math.max(1, Number.parseInt(params.get("level") || "1", 10) || 1);
newRun(startLevelNumber, baseSeed, shotMode ? "playing" : "title");
if (shotMode) {
  applyShot(state, shotMode);
  updateExplored();
  computeScore();
  if (state.phase === "won") state.rating = ratingFor();
  // Park the lantern aim toward the exit so the cone reads in stills.
  state.aimAngle = Math.atan2(state.exit[1] + 0.5 - state.player.y, state.exit[0] + 0.5 - state.player.x);
  input.mouse.x = VIEW.width * 0.7;
  input.mouse.y = VIEW.height * 0.35;
}

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shotMode) update(dt, now);
  else {
    // Screenshot stills keep the wisps drifting gently, nothing else moves.
    for (const wisp of state.wisps) wisp.phase += dt * 0.4;
  }
  render(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
