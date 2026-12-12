// Maze generation and route-finding.
// A recursive-backtracker maze, lightly braided with loops so a wrong
// turn can be recovered from, then dressed with seals, wisps and an exit
// placed by true walking distance — never by straight-line luck.

import { makeRng, shuffle } from "./random.js";

export const WALL = 1;
export const FLOOR = 0;

export function generateMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[at(nx, ny)] === WALL) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[at(wx, wy)] = FLOOR;
    grid[at(nx, ny)] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls to make loops worth routing.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[at(x, y)] !== WALL) continue;
      const horizontal = grid[at(x - 1, y)] === FLOOR && grid[at(x + 1, y)] === FLOOR;
      const vertical = grid[at(x, y - 1)] === FLOOR && grid[at(x, y + 1)] === FLOOR;
      if ((horizontal || vertical) && rng() < braid) grid[at(x, y)] = FLOOR;
    }
  }
  return { cols, rows, grid };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && maze.grid[y * maze.cols + x] === FLOOR;
}

export function floorNeighbours(maze, x, y) {
  const out = [];
  if (isFloor(maze, x + 1, y)) out.push([x + 1, y]);
  if (isFloor(maze, x - 1, y)) out.push([x - 1, y]);
  if (isFloor(maze, x, y + 1)) out.push([x, y + 1]);
  if (isFloor(maze, x, y - 1)) out.push([x, y - 1]);
  return out;
}

// Breadth-first distances from one cell; -1 means unreachable.
export function distanceField(maze, startX, startY) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[startX, startY]];
  dist[startY * maze.cols + startX] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [nx, ny] of floorNeighbours(maze, x, y)) {
      if (dist[ny * maze.cols + nx] === -1) {
        dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest walking path between two cells, inclusive of both ends.
export function findPath(maze, fromX, fromY, toX, toY) {
  if (!isFloor(maze, toX, toY)) return null;
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [[fromX, fromY]];
  prev[fromY * maze.cols + fromX] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === toX && y === toY) break;
    for (const [nx, ny] of floorNeighbours(maze, x, y)) {
      if (prev[ny * maze.cols + nx] === -2) {
        prev[ny * maze.cols + nx] = y * maze.cols + x;
        queue.push([nx, ny]);
      }
    }
  }
  let cursor = toY * maze.cols + toX;
  if (prev[cursor] === -2) return null;
  const path = [];
  while (cursor !== -1) {
    path.push([cursor % maze.cols, Math.floor(cursor / maze.cols)]);
    cursor = prev[cursor];
  }
  return path.reverse();
}

function deadEnds(maze) {
  const out = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (isFloor(maze, x, y) && floorNeighbours(maze, x, y).length === 1) out.push([x, y]);
    }
  }
  return out;
}

// Lay out one run: start corner, farthest exit by walking distance,
// seals in far dead ends, wisp patrol anchors in the middle distances.
// The shortest route is returned too, for par and score tuning.
export function layoutRun(maze, seed, sealCount, wispCount) {
  const rng = makeRng(seed ^ 0x51ab3);
  const start = [1, 1];
  const dist = distanceField(maze, start[0], start[1]);
  let exit = [maze.cols - 2, maze.rows - 2];
  let best = -1;
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      const d = dist[y * maze.cols + x];
      if (d > best) {
        best = d;
        exit = [x, y];
      }
    }
  }
  const ends = shuffle(rng, deadEnds(maze).filter(([x, y]) => !(x === start[0] && y === start[1]) && !(x === exit[0] && y === exit[1])));
  ends.sort((a, b) => dist[b[1] * maze.cols + b[0]] - dist[a[1] * maze.cols + a[0]]);
  const seals = [];
  for (const cell of ends) {
    if (seals.length >= sealCount) break;
    if (seals.every(([sx, sy]) => Math.abs(sx - cell[0]) + Math.abs(sy - cell[1]) >= 6)) seals.push(cell);
  }
  while (seals.length < sealCount && ends.length) {
    const cell = ends.pop();
    if (!seals.some(([sx, sy]) => sx === cell[0] && sy === cell[1])) seals.push(cell);
  }
  const midCells = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      const d = dist[y * maze.cols + x];
      if (d > best * 0.35 && d < best * 0.9) midCells.push([x, y]);
    }
  }
  const anchors = shuffle(rng, midCells).slice(0, Math.max(wispCount * 3, wispCount));
  return { start, exit, seals, anchors, shortest: best };
}
