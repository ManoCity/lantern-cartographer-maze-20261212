// All drawing: the inked maze, the lantern light, the filling map,
// and the counted run (time, steps, seals) around it.

import { BOARD, HUD, PALETTE, PANEL, PLAYER, VIEW, themeFor } from "./config.js";
import { cellHash } from "./random.js";
import { WALL } from "./maze.js";

export function boardGeometry(maze) {
  const tile = Math.min(BOARD.width / maze.cols, BOARD.height / maze.rows);
  return {
    tile,
    ox: BOARD.x + (BOARD.width - tile * maze.cols) / 2,
    oy: BOARD.y + (BOARD.height - tile * maze.rows) / 2,
  };
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  const tenths = Math.floor((seconds - whole) * 10);
  return `${mins}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panelBox(ctx, x, y, w, h) {
  rounded(ctx, x, y, w, h, 14);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = "left", weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function drawBackdrop(ctx, state, now) {
  const theme = themeFor(state.level);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.backdrop);
  grad.addColorStop(0.55, PALETTE.ink);
  grad.addColorStop(1, "#070a1c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i++) {
    const x = cellHash(i, 7, 31) * VIEW.width;
    const y = cellHash(i, 13, 37) * VIEW.height;
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.fillStyle = `rgba(210, 220, 255, ${0.16 * twinkle})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawHud(ctx, state) {
  panelBox(ctx, HUD.x, HUD.y, HUD.width, HUD.height);
  label(ctx, "LANTERN CARTOGRAPHER", HUD.x + 22, HUD.y + 24, 21, PALETTE.brassBright);
  label(ctx, `Depth ${state.level} · ${state.spec.name}`, HUD.x + 22, HUD.y + 47, 13, PALETTE.muted, "left", 400);

  const stats = [
    ["TIME", formatTime(state.time)],
    ["STEPS", String(state.steps)],
    ["SEALS", `${state.seals.filter((s) => s.taken).length} / ${state.seals.length}`],
    ["MAP INKED", `${Math.round(state.explored * 100)}%`],
    ["RUN", String(state.runs || 1)],
    ["SCORE", String(state.score)],
  ];
  stats.forEach(([name, value], i) => {
    const x = 448 + i * 134;
    label(ctx, name, x, HUD.y + 20, 12, PALETTE.muted, "center");
    label(ctx, value, x, HUD.y + 44, 25, PALETTE.text, "center");
  });
}

function cellLight(state, cx, cy) {
  const dx = cx + 0.5 - state.player.x;
  const dy = cy + 0.5 - state.player.y;
  const dist = Math.hypot(dx, dy);
  let light = Math.max(0, 1 - dist / PLAYER.sight);
  if (dist > 0.01 && dist < PLAYER.coneReach) {
    let angle = Math.atan2(dy, dx) - state.aimAngle;
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    if (Math.abs(angle) < PLAYER.coneHalfAngle) {
      light = Math.max(light, (1 - dist / PLAYER.coneReach) * (1 - Math.abs(angle) / PLAYER.coneHalfAngle) + 0.25);
    }
  }
  if (state.ping > 0) {
    const ring = (1 - state.ping) * 9;
    if (Math.abs(dist - ring) < 1.4) light = Math.max(light, 0.75 * state.ping);
  }
  return Math.min(1, light);
}

function drawMaze(ctx, state, now) {
  const { maze } = state;
  const theme = themeFor(state.level);
  const { tile, ox, oy } = boardGeometry(maze);
  panelBox(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12);
  ctx.save();
  rounded(ctx, ox, oy, tile * maze.cols, tile * maze.rows, 8);
  ctx.clip();

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = ox + x * tile;
      const py = oy + y * tile;
      const index = y * maze.cols + x;
      const light = cellLight(state, x, y);
      const visited = state.visited.has(index);
      if (maze.grid[index] === WALL) {
        const shade = 0.45 + 0.55 * light;
        ctx.fillStyle = visited || light > 0.05 ? mix(theme.wallFace, theme.wallTop, shade) : theme.darkFloor;
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        ctx.fillStyle = `rgba(140, 160, 255, ${0.10 + 0.30 * light})`;
        ctx.fillRect(px, py, tile, Math.max(2, tile * 0.16));
        ctx.fillStyle = `rgba(5, 8, 24, ${0.35 - 0.15 * light})`;
        ctx.fillRect(px, py + tile * 0.82, tile, tile * 0.18);
        // Brick courses, offset per row, so walls read as built stone.
        ctx.strokeStyle = `rgba(10, 14, 40, ${0.25 + 0.3 * light})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py + tile * 0.5);
        ctx.lineTo(px + tile, py + tile * 0.5);
        const seam = px + tile * (y % 2 ? 0.3 : 0.68);
        ctx.moveTo(seam, py + tile * 0.16);
        ctx.lineTo(seam, py + tile * 0.5);
        ctx.moveTo(px + tile * (y % 2 ? 0.72 : 0.28), py + tile * 0.5);
        ctx.lineTo(px + tile * (y % 2 ? 0.72 : 0.28), py + tile * 0.82);
        ctx.stroke();
        if (cellHash(x, y, 3) > 0.72) {
          ctx.fillStyle = `rgba(${theme.moss}, ${0.10 + 0.22 * light})`;
          ctx.beginPath();
          ctx.arc(px + tile * (0.25 + cellHash(x, y, 5) * 0.5), py + tile * 0.72, tile * 0.13, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Uninked corridors stay dim stone; walked ones become parchment.
        const base = visited ? ((x + y) % 2 ? theme.floorA : theme.floorB) : theme.darkFloor;
        ctx.fillStyle = visited ? mix(base, "#fff3cf", light * 0.45) : mix(base, theme.darkFloorLit, light * 0.8);
        ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
        ctx.strokeStyle = visited ? theme.floorLine : "rgba(120, 140, 230, 0.16)";
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        if (visited && cellHash(x, y, 9) > 0.8) {
          ctx.fillStyle = "rgba(122, 90, 44, 0.35)";
          ctx.beginPath();
          ctx.arc(px + tile * cellHash(x, y, 11), py + tile * cellHash(x, y, 13), 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawChalk(ctx, state, tile, ox, oy);
  drawExit(ctx, state, tile, ox, oy, now);
  for (const seal of state.seals) if (!seal.taken) drawSeal(ctx, seal, tile, ox, oy, now);
  drawTorches(ctx, state, tile, ox, oy, now);
  for (const wisp of state.wisps) drawWisp(ctx, wisp, tile, ox, oy, now);
  drawPathHint(ctx, state, tile, ox, oy);
  drawPlayer(ctx, state, tile, ox, oy, now);
  drawLanternGlow(ctx, state, tile, ox, oy, now);
  drawParticles(ctx, state);
  ctx.restore();

  // Objective compass: a brass arrow at the board edge toward the goal.
  const goal = state.gateOpen ? state.exit : nearestSeal(state) || state.exit;
  if (goal) {
    const angle = Math.atan2(goal[1] + 0.5 - state.player.y, goal[0] + 0.5 - state.player.x);
    const cx = ox + state.player.x * tile;
    const cy = oy + state.player.y * tile;
    const ax = cx + Math.cos(angle) * tile * 1.15;
    const ay = cy + Math.sin(angle) * tile * 1.15;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = state.gateOpen ? PALETTE.exitGlow : PALETTE.brassBright;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function nearestSeal(state) {
  let best = null;
  let bestDist = Infinity;
  for (const seal of state.seals) {
    if (seal.taken) continue;
    const d = Math.hypot(seal.x + 0.5 - state.player.x, seal.y + 0.5 - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = [seal.x, seal.y];
    }
  }
  return best;
}

function drawChalk(ctx, state, tile, ox, oy) {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = Math.max(2, tile * 0.09);
  ctx.lineCap = "round";
  for (const index of state.chalk) {
    const x = index % state.maze.cols;
    const y = Math.floor(index / state.maze.cols);
    const cx = ox + (x + 0.5) * tile;
    const cy = oy + (y + 0.5) * tile;
    const r = tile * 0.26;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawExit(ctx, state, tile, ox, oy, now) {
  const [ex, ey] = state.exit;
  const px = ox + ex * tile;
  const py = oy + ey * tile;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
  const glow = ctx.createRadialGradient(px + tile / 2, py + tile / 2, 2, px + tile / 2, py + tile / 2, tile * 1.7);
  glow.addColorStop(0, state.gateOpen ? `rgba(123, 241, 211, ${0.55 + 0.3 * pulse})` : "rgba(233, 180, 76, 0.4)");
  glow.addColorStop(1, "rgba(123, 241, 211, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - tile, py - tile, tile * 3, tile * 3);
  // A pillar of light rises from the gate so the way out is findable
  // at a glance across the whole board: chained and amber while the
  // seals are missing, tall and mint once the gate stands open.
  const pillarH = tile * (state.gateOpen ? 4.6 : 2.6);
  const pillar = ctx.createLinearGradient(0, py + tile - pillarH, 0, py + tile);
  const pillarRgb = state.gateOpen ? "123, 241, 211" : "255, 205, 110";
  pillar.addColorStop(0, `rgba(${pillarRgb}, 0)`);
  pillar.addColorStop(1, `rgba(${pillarRgb}, ${state.gateOpen ? 0.42 + 0.18 * pulse : 0.30})`);
  ctx.fillStyle = pillar;
  const pillarW = tile * (state.gateOpen ? 0.72 : 0.5);
  ctx.fillRect(px + tile / 2 - pillarW / 2, py + tile - pillarH, pillarW, pillarH);
  // Rings breathe outward from the threshold.
  for (let i = 0; i < 2; i++) {
    const phase = (now * 0.55 + i * 0.5) % 1;
    ctx.strokeStyle = `rgba(${pillarRgb}, ${0.55 * (1 - phase)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(px + tile / 2, py + tile * 0.82, tile * (0.4 + phase * 1.15), tile * (0.16 + phase * 0.42), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Stone arch with a door of light.
  ctx.fillStyle = "#4a3a18";
  ctx.fillRect(px + tile * 0.08, py + tile * 0.05, tile * 0.84, tile * 0.95);
  ctx.fillStyle = state.gateOpen ? mix("#1d7a68", PALETTE.exitGlow, 0.35 + 0.4 * pulse) : "#6b5320";
  ctx.beginPath();
  ctx.moveTo(px + tile * 0.2, py + tile);
  ctx.lineTo(px + tile * 0.2, py + tile * 0.38);
  ctx.quadraticCurveTo(px + tile * 0.5, py + tile * 0.02, px + tile * 0.8, py + tile * 0.38);
  ctx.lineTo(px + tile * 0.8, py + tile);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.stroke();
  if (!state.gateOpen) {
    // Chains crossed over the door until every seal is gathered.
    ctx.strokeStyle = "#2b2110";
    ctx.lineWidth = Math.max(2.5, tile * 0.1);
    ctx.beginPath();
    ctx.moveTo(px + tile * 0.18, py + tile * 0.42);
    ctx.lineTo(px + tile * 0.82, py + tile * 0.72);
    ctx.moveTo(px + tile * 0.82, py + tile * 0.42);
    ctx.lineTo(px + tile * 0.18, py + tile * 0.72);
    ctx.stroke();
  }
  // The EXIT sign rides above the arch on a dark pill, chained count
  // included, so it reads even shrunk to a thumbnail.
  const remaining = state.seals.filter((s) => !s.taken).length;
  const sign = state.gateOpen ? "EXIT" : `EXIT 🔒 ${remaining}`;
  const signSize = Math.max(14, tile * 0.52);
  ctx.font = `700 ${signSize}px Georgia, 'Times New Roman', serif`;
  const signW = ctx.measureText(sign).width + 18;
  rounded(ctx, px + tile / 2 - signW / 2, py - tile * 0.72, signW, signSize + 10, (signSize + 10) / 2);
  ctx.fillStyle = "rgba(11, 16, 38, 0.88)";
  ctx.fill();
  ctx.strokeStyle = state.gateOpen ? PALETTE.exitGlow : PALETTE.brass;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  label(ctx, sign, px + tile / 2, py - tile * 0.72 + (signSize + 10) / 2 + 1, signSize, state.gateOpen ? PALETTE.exitGlow : PALETTE.brassBright, "center");
}

function drawSeal(ctx, seal, tile, ox, oy, now) {
  const cx = ox + (seal.x + 0.5) * tile;
  const cy = oy + (seal.y + 0.5) * tile + Math.sin(now * 2.6 + seal.x) * tile * 0.06;
  const r = tile * 0.34;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.4);
  glow.addColorStop(0, "rgba(255, 217, 122, 0.75)");
  glow.addColorStop(1, "rgba(255, 217, 122, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now * 1.4 + seal.y);
  ctx.fillStyle = PALETTE.brass;
  ctx.strokeStyle = "#8a5a14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = i % 2 ? r * 0.62 : r;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTorches(ctx, state, tile, ox, oy, now) {
  for (let y = 1; y < state.maze.rows - 1; y++) {
    for (let x = 1; x < state.maze.cols - 1; x++) {
      if (state.maze.grid[y * state.maze.cols + x] !== WALL) continue;
      if (cellHash(x, y, 21) < 0.93) continue;
      if (cellLight(state, x, y) < 0.08 && !state.visited.has(y * state.maze.cols + x)) continue;
      const cx = ox + (x + 0.5) * tile;
      const cy = oy + (y + 0.5) * tile;
      const flicker = 0.8 + 0.25 * Math.sin(now * 11 + x * 3 + y * 7);
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 1.5 * flicker);
      glow.addColorStop(0, "rgba(255, 170, 60, 0.5)");
      glow.addColorStop(1, "rgba(255, 170, 60, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - tile * 1.5, cy - tile * 1.5, tile * 3, tile * 3);
      ctx.fillStyle = "#ffb03c";
      ctx.beginPath();
      ctx.ellipse(cx, cy, tile * 0.11, tile * 0.2 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0b3";
      ctx.beginPath();
      ctx.ellipse(cx, cy + tile * 0.05, tile * 0.055, tile * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWisp(ctx, wisp, tile, ox, oy, now) {
  const cx = ox + wisp.x * tile;
  const cy = oy + wisp.y * tile + Math.sin(now * 3.4 + wisp.phase) * tile * 0.08;
  const r = tile * 0.32;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.6);
  glow.addColorStop(0, "rgba(143, 216, 255, 0.8)");
  glow.addColorStop(1, "rgba(143, 216, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 2.6, cy - r * 2.6, r * 5.2, r * 5.2);
  ctx.fillStyle = "#dff4ff";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.25);
  ctx.quadraticCurveTo(cx + r, cy - r * 0.2, cx + r * 0.72, cy + r * 0.55);
  ctx.quadraticCurveTo(cx + r * 0.3, cy + r * 0.25, cx, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r * 0.3, cy + r * 0.25, cx - r * 0.72, cy + r * 0.55);
  ctx.quadraticCurveTo(cx - r, cy - r * 0.2, cx, cy - r * 1.25);
  ctx.fill();
  ctx.fillStyle = "#123a5e";
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.12, r * 0.13, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.3, cy - r * 0.12, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawPathHint(ctx, state, tile, ox, oy) {
  if (!state.clickPath || state.clickPath.length < 2) return;
  ctx.strokeStyle = "rgba(46, 196, 182, 0.75)";
  ctx.lineWidth = Math.max(2, tile * 0.1);
  ctx.setLineDash([tile * 0.22, tile * 0.18]);
  ctx.beginPath();
  state.clickPath.forEach(([x, y], i) => {
    const px = ox + (x + 0.5) * tile;
    const py = oy + (y + 0.5) * tile;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPlayer(ctx, state, tile, ox, oy, now) {
  const { player } = state;
  const cx = ox + player.x * tile;
  const bob = player.moving ? Math.abs(Math.sin(player.stepPhase)) * tile * 0.07 : Math.sin(now * 2) * tile * 0.02;
  const cy = oy + player.y * tile - bob;
  const r = tile * 0.36;
  // A brass ring under the cartographer, so the eye finds her first.
  ctx.strokeStyle = `rgba(255, 217, 122, ${0.55 + 0.3 * Math.sin(now * 4)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, oy + player.y * tile + r * 0.85, r * 1.25, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, oy + player.y * tile + r * 0.85, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = "#7a2e4f";
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.05);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.82, cy + r * 1.05);
  ctx.quadraticCurveTo(cx, cy + r * 0.78, cx - r * 0.82, cy + r * 1.05);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.05);
  ctx.fill();
  ctx.strokeStyle = "#4d1a30";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood and face
  ctx.fillStyle = "#a03a63";
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.52, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(cx + Math.cos(player.face) * r * 0.14, cy - r * 0.44, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b1a12";
  ctx.beginPath();
  ctx.arc(cx - r * 0.16, cy - r * 0.48, r * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.2, cy - r * 0.48, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // Satchel strap and the map scroll
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.6, cy - r * 0.1);
  ctx.lineTo(cx + r * 0.62, cy + r * 0.72);
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.save();
  ctx.translate(cx - r * 0.78, cy + r * 0.42);
  ctx.rotate(0.7);
  ctx.fillRect(-r * 0.16, -r * 0.5, r * 0.32, r);
  ctx.restore();
  // Lantern in the aimed hand
  const lx = cx + Math.cos(state.aimAngle) * r * 1.25;
  const ly = cy + Math.sin(state.aimAngle) * r * 0.9 + r * 0.25;
  ctx.strokeStyle = "#3a2a12";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(state.aimAngle) * r * 0.55, cy + r * 0.3);
  ctx.lineTo(lx, ly - r * 0.42);
  ctx.stroke();
  ctx.fillStyle = "#2b2110";
  ctx.fillRect(lx - r * 0.3, ly - r * 0.42, r * 0.6, r * 0.78);
  ctx.fillStyle = "#ffd97a";
  ctx.fillRect(lx - r * 0.2, ly - r * 0.3, r * 0.4, r * 0.54);
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath();
  ctx.ellipse(lx, ly, r * 0.11, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanternGlow(ctx, state, tile, ox, oy, now) {
  const cx = ox + state.player.x * tile;
  const cy = oy + state.player.y * tile;
  const flicker = 1 + 0.035 * Math.sin(now * 9.3) + 0.02 * Math.sin(now * 23.7);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const halo = ctx.createRadialGradient(cx, cy, tile * 0.3, cx, cy, tile * PLAYER.sight * flicker);
  halo.addColorStop(0, "rgba(255, 205, 110, 0.30)");
  halo.addColorStop(0.55, "rgba(255, 180, 80, 0.12)");
  halo.addColorStop(1, "rgba(255, 180, 80, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - tile * 6, cy - tile * 6, tile * 12, tile * 12);
  // Aimed cone toward the mouse
  const reach = tile * PLAYER.coneReach;
  const cone = ctx.createRadialGradient(cx, cy, tile * 0.4, cx, cy, reach);
  cone.addColorStop(0, "rgba(255, 220, 140, 0.26)");
  cone.addColorStop(1, "rgba(255, 220, 140, 0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, reach, state.aimAngle - PLAYER.coneHalfAngle, state.aimAngle + PLAYER.coneHalfAngle);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (state.ping > 0) {
    ctx.strokeStyle = `rgba(123, 241, 211, ${0.8 * state.ping})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, (1 - state.ping) * tile * 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, state, now) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  const x = PANEL.x + 20;
  label(ctx, "THE FILLING MAP", x, PANEL.y + 28, 19, PALETTE.brassBright);
  label(ctx, "ink spreads where your lantern has been", x, PANEL.y + 52, 12.5, PALETTE.muted, "left", 400);
  drawMinimap(ctx, state, now);

  let y = PANEL.y + 330;
  const remaining = state.seals.filter((s) => !s.taken).length;
  const objective = state.gateOpen
    ? "The gate stands open — run for the EXIT!"
    : `Find ${remaining} brass seal${remaining === 1 ? "" : "s"} to unchain the exit.`;
  rounded(ctx, x, y, PANEL.width - 40, 58, 10);
  ctx.fillStyle = state.gateOpen ? "rgba(29, 122, 104, 0.55)" : "rgba(233, 180, 76, 0.16)";
  ctx.fill();
  ctx.strokeStyle = state.gateOpen ? PALETTE.exitGlow : PALETTE.panelEdge;
  ctx.stroke();
  wrapText(ctx, objective, x + 14, y + 20, PANEL.width - 68, 17, 15, PALETTE.text);

  y += 76;
  label(ctx, "STAMINA", x, y, 12, PALETTE.muted);
  rounded(ctx, x + 92, y - 7, PANEL.width - 132, 14, 7);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  rounded(ctx, x + 92, y - 7, (PANEL.width - 132) * (state.player.stamina / PLAYER.staminaMax), 14, 7);
  ctx.fillStyle = state.player.stamina > 25 ? PALETTE.teal : PALETTE.danger;
  ctx.fill();

  y += 34;
  const rows = [
    ["Wisps touched", `${state.catches}  (+10s each)`],
    ["Chalk marks", String(state.chalk.size)],
    ["Par time", formatTime(state.spec.par)],
    ["Runs counted", String(state.runs || 1)],
    ["Best depth", state.best ? `Depth ${state.best}` : "—"],
  ];
  for (const [name, value] of rows) {
    label(ctx, name, x, y, 14, PALETTE.muted, "left", 400);
    label(ctx, value, PANEL.x + PANEL.width - 20, y, 14, PALETTE.text, "right");
    y += 22;
  }
  y += 4;
  label(ctx, "WASD walk · mouse aims lantern", x, y, 13, PALETTE.muted, "left", 400);
  label(ctx, "Click corridor to path-walk · Shift sprint", x, y + 20, 13, PALETTE.muted, "left", 400);
  label(ctx, "C chalk · Space ping · P pause · R restart", x, y + 40, 13, PALETTE.muted, "left", 400);
}

function drawMinimap(ctx, state, now) {
  const { maze } = state;
  const boxX = PANEL.x + 20;
  const boxY = PANEL.y + 68;
  const boxW = PANEL.width - 40;
  const boxH = 238;
  rounded(ctx, boxX, boxY, boxW, boxH, 10);
  // Uncharted parchment stays dark ink-blue, so the map visibly fills
  // with parchment and brown walls exactly where the lantern has been.
  ctx.fillStyle = "#232a52";
  ctx.fill();
  ctx.save();
  rounded(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.clip();
  const tile = Math.min(boxW / maze.cols, boxH / maze.rows);
  const ox = boxX + (boxW - tile * maze.cols) / 2;
  const oy = boxY + (boxH - tile * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const index = y * maze.cols + x;
      if (!state.visited.has(index)) continue;
      ctx.fillStyle = maze.grid[index] === WALL ? themeFor(state.level).mapWall : "#f7ecc8";
      ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.4, tile + 0.4);
    }
  }
  // Start, seals already glimpsed, exit once inked nearby, and you.
  ctx.fillStyle = "#7a2e4f";
  ctx.beginPath();
  ctx.arc(ox + (state.start[0] + 0.5) * tile, oy + (state.start[1] + 0.5) * tile, Math.max(3, tile * 0.4), 0, Math.PI * 2);
  ctx.fill();
  for (const seal of state.seals) {
    if (seal.taken || !state.visited.has(seal.y * maze.cols + seal.x)) continue;
    ctx.fillStyle = "#c98a12";
    ctx.beginPath();
    ctx.arc(ox + (seal.x + 0.5) * tile, oy + (seal.y + 0.5) * tile, Math.max(3.5, tile * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  const exitSeen = state.visited.has(state.exit[1] * maze.cols + state.exit[0]) || state.gateOpen;
  if (exitSeen) {
    ctx.fillStyle = "#12876f";
    const ex = ox + (state.exit[0] + 0.5) * tile;
    const ey = oy + (state.exit[1] + 0.5) * tile;
    ctx.fillRect(ex - tile * 0.45, ey - tile * 0.45, tile * 0.9, tile * 0.9);
    label(ctx, "EXIT", ex, ey - tile * 0.95, 11, "#0d5c4b", "center");
  }
  // Wisps show on the map only where ink already covers them: the
  // chart warns you about the dark you have actually charted.
  for (const wisp of state.wisps) {
    const wx = Math.floor(wisp.x);
    const wy = Math.floor(wisp.y);
    if (!state.visited.has(wy * maze.cols + wx)) continue;
    ctx.fillStyle = "#3d9bd6";
    ctx.beginPath();
    ctx.arc(ox + wisp.x * tile, oy + wisp.y * tile, Math.max(3, tile * 0.38), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#dff4ff";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  const px = ox + state.player.x * tile;
  const py = oy + state.player.y * tile;
  ctx.strokeStyle = `rgba(163, 38, 83, ${0.5 + 0.4 * Math.sin(now * 5)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(6, tile * 0.8), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#c2185b";
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.5, tile * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(90, 70, 50, 0.6)";
  ctx.lineWidth = 1.5;
  rounded(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, size, color) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const words = text.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

function drawMessage(ctx, state, now) {
  if (!state.message || now > state.messageUntil) return;
  const alpha = Math.min(1, (state.messageUntil - now) / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  const text = state.message;
  ctx.font = "700 22px Georgia, serif";
  const width = ctx.measureText(text).width + 48;
  const x = (BOARD.x + BOARD.width / 2) - width / 2;
  const y = BOARD.y + BOARD.height - 52;
  rounded(ctx, x, y, width, 42, 21);
  ctx.fillStyle = "rgba(11, 16, 38, 0.88)";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  label(ctx, text, BOARD.x + BOARD.width / 2, y + 22, 22, PALETTE.text, "center");
  ctx.restore();
}

function drawOverlay(ctx, state) {
  if (state.phase === "playing") return;
  ctx.fillStyle = "rgba(5, 8, 24, 0.55)";
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  const w = 620;
  const h = state.phase === "won" ? 430 : 400;
  const x = BOARD.x + (BOARD.width - w) / 2;
  const y = BOARD.y + (BOARD.height - h) / 2;
  panelBox(ctx, x, y, w, h);
  const cx = x + w / 2;
  if (state.phase === "title") {
    label(ctx, "🏮 LANTERN CARTOGRAPHER", cx, y + 62, 36, PALETTE.brassBright, "center");
    label(ctx, "Chart the maze by lantern-light. Gather the brass seals,", cx, y + 112, 17, PALETTE.text, "center", 400);
    label(ctx, "unchain the exit gate, and ink every corridor you dare.", cx, y + 138, 17, PALETTE.text, "center", 400);
    const lines = [
      "W A S D / arrows — walk        Mouse — aim the lantern",
      "Click a corridor — path-walk there    Shift — sprint",
      "C — chalk mark    Space — ping    Wisps cost +10 seconds",
    ];
    lines.forEach((line, i) => label(ctx, line, cx, y + 196 + i * 32, 16, PALETTE.muted, "center", 400));
    drawButton(ctx, cx - 150, y + h - 92, 300, 54, "▶  BEGIN THE RUN");
    label(ctx, "or press Enter", cx, y + h - 22, 13, PALETTE.muted, "center", 400);
  } else if (state.phase === "paused") {
    label(ctx, "PAUSED", cx, y + 90, 40, PALETTE.brassBright, "center");
    label(ctx, "The lantern waits. The map keeps its ink.", cx, y + 145, 17, PALETTE.text, "center", 400);
    drawButton(ctx, cx - 150, y + h - 150, 300, 54, "▶  RESUME  (P)");
    label(ctx, "R restarts this maze · N charts a new one", cx, y + h - 62, 14, PALETTE.muted, "center", 400);
  } else if (state.phase === "won") {
    label(ctx, "✦ THE GATE IS BEHIND YOU ✦", cx, y + 58, 32, PALETTE.exitGlow, "center");
    label(ctx, `Depth ${state.level} charted — ${state.spec.name}`, cx, y + 100, 17, PALETTE.text, "center", 400);
    const rows = [
      ["Time", formatTime(state.time)],
      ["Steps counted", String(state.steps)],
      ["Map inked", `${Math.round(state.explored * 100)}%`],
      ["Seals gathered", `${state.seals.length} / ${state.seals.length}`],
      ["Wisp touches", String(state.catches)],
      ["Score", String(state.score)],
      ["Rating", state.rating],
    ];
    rows.forEach(([name, value], i) => {
      const rowY = y + 148 + i * 32;
      label(ctx, name, cx - 190, rowY, 17, PALETTE.muted, "left", 400);
      label(ctx, value, cx + 190, rowY, 19, PALETTE.text, "right");
    });
    drawButton(ctx, cx - 170, y + h - 72, 340, 52, `▶  DESCEND TO DEPTH ${state.level + 1}`);
  }
}

function drawButton(ctx, x, y, w, h, text) {
  rounded(ctx, x, y, w, h, 14);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "#e9b44c");
  grad.addColorStop(1, "#b97e1e");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "#ffe1a0";
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, 20, "#2b1d05", "center");
}

export function buttonRect(state) {
  const w = state.phase === "won" ? 340 : 300;
  const h = state.phase === "won" ? 430 : 400;
  const x = BOARD.x + (BOARD.width - 620) / 2;
  const y = BOARD.y + (BOARD.height - h) / 2;
  if (state.phase === "title") return { x: x + 310 - 150, y: y + h - 92, w, h: 54 };
  if (state.phase === "paused") return { x: x + 310 - 150, y: y + h - 150, w, h: 54 };
  if (state.phase === "won") return { x: x + 310 - 170, y: y + h - 72, w, h: 52 };
  return null;
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const clamp = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * clamp);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * clamp);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * clamp);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function render(ctx, state, now) {
  drawBackdrop(ctx, state, now);
  drawHud(ctx, state);
  drawMaze(ctx, state, now);
  drawPanel(ctx, state, now);
  drawMessage(ctx, state, now);
  drawOverlay(ctx, state);
}
