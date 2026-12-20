// Verdigris Canyon Rescue hand-in program (Node 22, standard library only).
// The playable game is the static site under game/; this program copies game/
// and screenshots/ into /output and writes /output/dossier.json with the
// vendored make.fun library, which is what the judge reads.
// Locally, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game/ file-count, size and path-length limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Verdigris Canyon Rescue handed in: game/, screenshots/ and dossier.json written.');
  console.log('Sortie: 4 survey gates, 2 winch rescues, rim hospital pad landing.');
  const shotDir = join(out, 'screenshots');
  const shots = existsSync(shotDir) ? readdirSync(shotDir).sort() : [];
  for (const shot of shots) {
    const bytes = statSync(join(shotDir, shot)).size;
    console.log(`screenshot ${shot}: ${bytes} bytes`);
  }
  const gameFiles = readdirSync(join(out, 'game', 'src')).sort();
  console.log(`game modules: ${gameFiles.join(', ')}`);
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`dossier.json: ${dossierBytes} bytes (cap ${caps.text_max_bytes} text bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
