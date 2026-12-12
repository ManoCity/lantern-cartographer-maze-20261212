// Lantern Cartographer — shared constants: board geometry, level curve, palette.
// One clear job: every number the other modules agree on lives here.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 96, width: 884, height: 600 };
export const PANEL = { x: 932, y: 96, width: 324, height: 600 };
export const HUD = { x: 24, y: 18, width: 1232, height: 62 };

export const LEVELS = [
  { name: "The Sunken Arcade", cols: 21, rows: 15, seals: 3, wisps: 1, braid: 0.16, par: 95 },
  { name: "The Flooded Stacks", cols: 25, rows: 17, seals: 3, wisps: 2, braid: 0.13, par: 140 },
  { name: "The Clockwork Deep", cols: 29, rows: 19, seals: 4, wisps: 3, braid: 0.11, par: 195 },
  { name: "The Starless Vault", cols: 33, rows: 21, seals: 4, wisps: 4, braid: 0.09, par: 260 },
  { name: "The Cartographer's Tomb", cols: 37, rows: 23, seals: 5, wisps: 5, braid: 0.08, par: 340 },
];

export function levelSpec(level) {
  const base = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
  if (level <= LEVELS.length) return base;
  const extra = level - LEVELS.length;
  return {
    ...base,
    name: `The Uncharted Deep ${extra + 1}`,
    cols: base.cols + extra * 2,
    rows: base.rows + extra * 2,
    wisps: base.wisps + extra,
    par: base.par + extra * 70,
  };
}

export const PLAYER = {
  radius: 0.30,          // in tiles
  speed: 4.6,            // tiles per second
  sprintSpeed: 6.8,
  staminaMax: 100,
  staminaDrain: 30,
  staminaRegen: 24,
  sight: 4.6,            // lantern radius in tiles
  coneReach: 7.5,        // mouse-aimed lantern cone reach
  coneHalfAngle: 0.52,   // radians
};

export const WISP = { speed: 1.55, radius: 0.34, catchDistance: 0.52, timePenalty: 10 };

export const PALETTE = {
  ink: "#0b1026",
  deep: "#131a3a",
  wallTop: "#3d4a8a",
  wallFace: "#27315f",
  wallEdge: "#5a6cb8",
  floorA: "#e8d5a8",
  floorB: "#dec491",
  floorLine: "rgba(122, 90, 44, 0.28)",
  parchment: "#f3e3ba",
  parchmentDark: "#d9bd82",
  brass: "#e9b44c",
  brassBright: "#ffd97a",
  teal: "#2ec4b6",
  exitGlow: "#7bf1d3",
  danger: "#ff6b81",
  wisp: "#8fd8ff",
  text: "#f7ecd2",
  muted: "#b9c0e8",
  panel: "rgba(16, 22, 52, 0.92)",
  panelEdge: "rgba(233, 180, 76, 0.55)",
};

export const CONTROLS_TEXT = [
  ["W A S D / Arrows", "walk the maze"],
  ["Mouse", "aim the lantern cone"],
  ["Click a corridor", "walk there by the shortest known path"],
  ["Shift", "sprint (stamina)"],
  ["C / right-click", "drop a chalk mark"],
  ["Space", "ping: reveal a ring around you"],
  ["P", "pause"],
  ["R", "restart this maze"],
  ["N", "new maze, same depth"],
  ["M", "mute"],
];
