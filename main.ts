/**
 * This is EMBER CUP, a 5-a-side arcade soccer game (top-down pitch, Ember versus Azure,
 * first to 5 goals or most goals in 90 seconds); the game itself is the static files
 * under game/ (game/index.html and its ES modules, loaded offline by a desktop browser);
 * this program copies game/ and screenshots/ from beside itself into the output directory
 * and writes dossier.json there, the summary the judge reads, built with the vendored
 * make.fun library; locally you serve it with `node serve.ts` and open http://localhost:8080;
 * outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output, with the
 * example lines: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts.
 * 
 * Note that buildDossier stops at its first refusal. Therefore, main.ts re-checks the
 * output tree against the caps to print every refusal before exiting with status 1.
 */

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import {
  closeSync,
  lstatSync,
  openSync,
  readdirSync,
  readSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyDirectory(src: string, dest: string): void {
  if (!existsSync(src)) return;
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function copyFolderIfExists(folderName: string): void {
  const src = join(rootDir, folderName);
  const dest = join(outDir, folderName);
  copyDirectory(src, dest);
}

/**
 * Only text_max_bytes shapes the bytes while the others refuse an entry the
 * scorer would refuse (more than 4 screenshots or one over 256 KiB; more than
 * 993 files in game/ or 48 MiB of game files in all, or a path under game/
 * over 1000 bytes).
 */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function checkRefusals(dir: string, caps: DossierCaps): string[] {
  const refusals: string[] = [];
  const gameDir = join(dir, 'game');
  let gameStat;
  try {
    gameStat = lstatSync(gameDir);
  } catch {
    // If game/ doesn't exist or can't be read, buildDossier throws
  }

  const maxFiles = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? 1000;

  if (existsSync(gameDir) && lstatSync(gameDir).isDirectory()) {
    let count = 0;
    let totalBytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let entries;
      try {
        entries = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path, 'utf8');
        if (pathBytes > maxPathBytes) {
          refusals.push(`game/${path}: path over ${maxPathBytes} bytes`);
        }
        let st;
        try {
          st = lstatSync(join(gameDir, path));
        } catch {
          continue;
        }
        count++;
        if (count > maxFiles) {
          refusals.push(`game/: more than ${maxFiles} files`);
        }
        if (st.isDirectory()) {
          stack.push(path);
        } else if (st.isFile()) {
          totalBytes += st.size;
          if (totalBytes > maxBytes) {
            refusals.push(`game/: more than ${maxBytes} bytes`);
          }
        } else {
          refusals.push(`game/${path}: special file`);
        }
      }
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const shotsMax = caps.screenshots?.max ?? 8;
  const shotsMaxBytes = caps.screenshots?.max_bytes ?? 4 * 1024 * 1024;
  if (!existsSync(shotsDir)) {
    refusals.push('screenshots/: missing directory');
  } else {
    try {
      const stat = lstatSync(shotsDir);
      if (!stat.isDirectory()) {
        refusals.push('screenshots/: not a directory');
      } else {
        const names = readdirSync(shotsDir, { withFileTypes: true })
          .filter((e) => e.isFile() && !e.name.startsWith('.'))
          .map((e) => e.name);
        if (names.length === 0) {
          refusals.push('screenshots/: empty directory');
        }
        if (names.length > shotsMax) {
          refusals.push(`screenshots/: more than ${shotsMax} screenshots`);
        }
        for (const name of names) {
          try {
            const size = lstatSync(join(shotsDir, name)).size;
            if (size > shotsMaxBytes) {
              refusals.push(`screenshots/${name}: over ${shotsMaxBytes} bytes`);
            }
          } catch {}
        }
      }
    } catch {
      refusals.push('screenshots/: cannot read directory');
    }
  }

  return refusals;
}

try {
  mkdirSync(outDir, { recursive: true });
  copyFolderIfExists('game');
  copyFolderIfExists('screenshots');

  const dossierContent = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossierContent, 'utf8');
} catch (errorInstance) {
  if (errorInstance instanceof DossierError) {
    const refs = checkRefusals(outDir, caps);
    for (const ref of refs) {
      console.error(ref);
    }
    console.error('Dossier build refused:', errorInstance.message);
    process.exit(1);
  }
  throw errorInstance;
}
