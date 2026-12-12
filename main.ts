// Lantern Cartographer — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: index.html plus its ES
// modules and stylesheet, playable offline in desktop Chrome with no
// network request. This program copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there with
// the vendored make.fun library, exactly as the gate rebuilds it.
//
// In the grader the output directory is /output. Locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play it locally by serving game/ with any static server, for example:
//   node serve.ts        (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps for this bounty: dossier text, screenshot count and
// size, and the game tree's file count, total bytes and path length.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const source = join(here, name);
  if (!existsSync(source)) {
    throw new Error(`missing ${name}/ beside main.ts`);
  }
  cpSync(source, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree("game");
copyTree("screenshots");
// The dossier is built from the copies in the output directory, so what
// the judge reads is byte for byte what this program handed in.
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log(`Lantern Cartographer handed in: game/, screenshots/ and dossier.json written to ${out}`);
