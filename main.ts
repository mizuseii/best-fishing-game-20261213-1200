// Lantern Tide — entry program for the make.fun "best fishing game"
// bounty (Node 22, standard library only, no build step).
//
// The game itself is the static site in game/: open game/index.html in
// a desktop browser and it plays offline, no network requests. This
// program's only job is the hand-in: copy game/ and screenshots/ next
// to the output directory and write dossier.json there with the
// vendored make.fun library, under the same caps the scorer applies.
//
// Run it locally the way the grader will:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Without MAKEFUN_OUTPUT_DIR it writes to /output.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps. text_max_bytes shapes how much source text the
// dossier carries; the rest refuse an entry the scorer would refuse
// (more than 4 screenshots, one over 256 KiB, an oversized game tree).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

copyEntryIntoOutput();
try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Tide: dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    // A refusal names what broke a cap; surface it plainly and fail,
    // because a dossier the scorer would reject is worse than none.
    console.error(`Lantern Tide: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
