// main.ts — Moonpetal Conservatory entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library, as the kit asks.
// Two things this program does differently from the starter, on purpose:
//   1. It never copies dotfiles. The grader rejects any output path whose
//      part starts with '.' (a .gitkeep the repo host adds breaks the run),
//      so the copy skips every entry whose name starts with '.' at any depth.
//   2. It runs static sanity checks first: no http(s) references in the
//      files the page can reach, screenshots within the size cap, and
//      game/index.html present. A refusal stops the run with exit code 1.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync, copyFileSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy a tree while skipping every entry whose name starts with '.'.
// (A .gitkeep, .DS_Store or any other dotfile must never reach /output:
// the grader refuses output paths with a dot-leading part.)
function copyWithoutDotfiles(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) copyWithoutDotfiles(from, to);
    else if (entry.isFile()) copyFileSync(from, to);
  }
}

function fail(msg: string): never {
  console.error(`main.ts: ${msg}`);
  process.exit(1);
}

// ---- static sanity checks (before the dossier is built) ----
const gameDir = join(here, 'game');
if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing.');
const indexBytes = lstatSync(join(gameDir, 'index.html')).size;
if (indexBytes > INDEX_HTML_MAX_BYTES) fail(`game/index.html is ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES}).`);

// No network references in any file the page can reach: index.html and the
// ES modules it loads. A single http(s) URL here fails the gate.
const reachable: string[] = [join(gameDir, 'index.html')];
const seen = new Set<string>();
const queue = [join(gameDir, 'index.html')];
while (queue.length > 0) {
  const file = queue.pop()!;
  if (seen.has(file)) continue;
  seen.add(file);
  let text = '';
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  if (/https?:\/\//.test(text) || /src\s*=\s*["']\/\//.test(text)) {
    fail(`${file} names a network URL — the game must load nothing over the network.`);
  }
  for (const m of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    const dep = join(file, '..', m[1]);
    if (existsSync(dep) && !seen.has(dep)) queue.push(dep);
  }
  for (const m of text.matchAll(/src=["'](\.[^"']+)["']/g)) {
    const dep = join(gameDir, m[1]);
    if (existsSync(dep) && !seen.has(dep)) queue.push(dep);
  }
}

const shotsDir = join(here, 'screenshots');
if (existsSync(shotsDir)) {
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ holds ${shots.length} images (need 3 or 4).`);
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > 262144) fail(`screenshots/${name} is ${bytes} bytes (max 262144).`);
  }
}

// ---- copy + dossier ----
mkdirSync(out, { recursive: true });
copyWithoutDotfiles(gameDir, join(out, 'game'));
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) copyWithoutDotfiles(shotsDir, join(out, 'screenshots'));

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: a compact local report when buildDossier refuses ----
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const countTree = (root: string): { entries: number; bytes: number; missingIndex: boolean } => {
    let entries = 0;
    let bytes = 0;
    let missingIndex = true;
    const stack = [root];
    while (stack.length > 0) {
      const d = stack.pop()!;
      for (const e of readdirSync(d, { withFileTypes: true })) {
        entries++;
        const p = join(d, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile()) {
          bytes += lstatSync(p).size;
          if (basename(p) === 'index.html' && d === root) missingIndex = false;
        } else found.push(`dossier: ${p} is a link or special file (plain files only)`);
      }
    }
    return { entries, bytes, missingIndex };
  };
  const game = join(dir, 'game');
  if (!existsSync(game)) found.push('dossier: game/ is missing or not a directory');
  else {
    const t = countTree(game);
    if (t.entries > (caps.game_max_files ?? Infinity)) found.push(`dossier cap: game/ has ${n(t.entries)} files and directories (max ${n(caps.game_max_files ?? 0)})`);
    if (t.bytes > (caps.game_max_bytes ?? Infinity)) found.push(`dossier cap: game/'s files come to ${n(t.bytes)} bytes (max ${n(caps.game_max_bytes ?? 0)})`);
    if (t.missingIndex) found.push('dossier: game/index.html is missing');
  }
  const shots = join(dir, 'screenshots');
  if (!existsSync(shots)) found.push('dossier: screenshots/ is missing or not a directory');
  else {
    const names = readdirSync(shots).filter((x) => !x.startsWith('.')).sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (names.length === 0) found.push('dossier: screenshots/ holds no image');
    if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(names.length)} files (max ${n(maxShots)})`);
    for (const name of names) {
      const bytes = lstatSync(join(shots, name)).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    }
  }
  return found;
}

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try { found = dossierRefusals(dir, caps); } catch { /* buildDossier's words below still apply */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

export { GAME_PATH_MAX_BYTES };
