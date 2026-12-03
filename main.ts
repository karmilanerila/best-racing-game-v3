// Scrapyard Rocket — hand-in program (Node 22, standard library only).
// The game lives in game/ beside this file (plain static files a desktop
// browser loads offline). This program copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the kit's vendored library,
// so the judge reads the game from the dossier. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const gameDir = join(here, "game");
const shotsDir = join(here, "screenshots");
if (!existsSync(gameDir)) {
  console.error("main.ts: game/ is missing beside main.ts — nothing to hand in");
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, "game"), { recursive: true });
if (existsSync(shotsDir)) {
  mkdirSync(join(out, "screenshots"), { recursive: true });
  cpSync(shotsDir, join(out, "screenshots"), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  const dossierBytes = statSync(join(out, "dossier.json")).size;
  console.log(`dossier.json written to ${out} (${dossierBytes.toLocaleString("en-US")} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error("dossier refused: " + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
