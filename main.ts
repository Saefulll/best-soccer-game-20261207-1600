// Kampung Kickoff — the hand-in step.
//
// Copies the playable game and its screenshots into the output directory and
// asks the kit library to describe them in dossier.json, which is what the
// bounty scorer reads. Run it as:
//
//   MAKEFUN_OUTPUT_DIR=/some/dir node main.ts
//
// With no MAKEFUN_OUTPUT_DIR set it writes to /output. Node 22, standard
// library only: no network, no packages, nothing but a copy and a dossier.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

/** The folder this file lives in: the repository root, wherever it is run from. */
function repositoryRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/** Where the hand-in goes: the environment's choice, else /output. */
function outputDirectory(): string {
  const chosen = process.env.MAKEFUN_OUTPUT_DIR;
  return chosen === undefined || chosen === '' ? '/output' : chosen;
}

/** Replace `target` with a fresh copy of `source` (files and folders alike). */
function refreshCopy(source: string, target: string): void {
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}

/** The dossier caps the bounty gate sets for this entry. */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// Stage the entry, then describe it. The dossier is built from the staged
// copies in the output directory, never from the repository directly, so the
// bytes it reports are the bytes the scorer will see.
const root = repositoryRoot();
const outDir = outputDirectory();

mkdirSync(outDir, { recursive: true });
refreshCopy(join(root, 'game'), join(outDir, 'game'));
refreshCopy(join(root, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, DOSSIER_CAPS);
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);

console.log(`hand-in ready: ${outDir} (dossier.json, ${dossier.length} bytes)`);
