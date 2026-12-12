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
  sight: 4.9,            // lantern radius in tiles
  coneReach: 7.8,        // mouse-aimed lantern cone reach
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

// One palette per depth, so descending visibly changes the world:
// indigo arcade, flooded teal, clockwork violet, starless slate,
// ember tomb. The parchment floor and brass seals stay constant —
// they are the cartographer's ink, not the maze's stone.
export const THEMES = [
  {
    wallTop: "#3d4a8a", wallFace: "#27315f", darkFloor: "#232c5c", darkFloorLit: "#3a478c",
    floorA: "#e8d5a8", floorB: "#dec491", floorLine: "rgba(122, 90, 44, 0.28)",
    backdrop: "#0d1330", mapWall: "#5a4632", accent: "#e9b44c", moss: "46, 196, 182",
  },
  {
    wallTop: "#1f6e7a", wallFace: "#14424f", darkFloor: "#17384a", darkFloorLit: "#256578",
    floorA: "#dcecc9", floorB: "#c6ddb4", floorLine: "rgba(52, 96, 60, 0.30)",
    backdrop: "#081e26", mapWall: "#3d5a4a", accent: "#2ec4b6", moss: "120, 230, 200",
  },
  {
    wallTop: "#5f4396", wallFace: "#3b2866", darkFloor: "#2c2154", darkFloorLit: "#4c3882",
    floorA: "#f0d7ae", floorB: "#e2c28e", floorLine: "rgba(130, 84, 40, 0.30)",
    backdrop: "#150e2e", mapWall: "#5a4468", accent: "#c98aff", moss: "233, 180, 76",
  },
  {
    wallTop: "#454e68", wallFace: "#272d42", darkFloor: "#1d2233", darkFloorLit: "#333c58",
    floorA: "#e3e7f0", floorB: "#ccd3e2", floorLine: "rgba(70, 82, 110, 0.30)",
    backdrop: "#0a0d18", mapWall: "#4a5064", accent: "#9fb4ff", moss: "159, 180, 255",
  },
  {
    wallTop: "#7a4230", wallFace: "#4c281e", darkFloor: "#3a211a", darkFloorLit: "#5e3628",
    floorA: "#f2ddae", floorB: "#e6cb8f", floorLine: "rgba(140, 90, 36, 0.32)",
    backdrop: "#1c0f0a", mapWall: "#6b4630", accent: "#ff9a5c", moss: "255, 154, 92",
  },
];

export function themeFor(level) {
  return THEMES[Math.min(level - 1, THEMES.length - 1)];
}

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
