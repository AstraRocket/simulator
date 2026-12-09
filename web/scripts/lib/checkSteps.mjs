import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineBuild } from './openrocketJava.mjs';

export const WEB = fileURLToPath(new URL('../..', import.meta.url));
const VITEST = join(WEB, 'node_modules/vitest/vitest.mjs');

let sink = null;

/** While set, every step's output also goes to `write`, so a failure can be shown again once the run ends. */
export const logTo = (write) => {
  sink = write;
};

/** Resolves true when the command exits 0. Its output still streams live while it is copied to the log. */
export const run = (cmd, args, env = {}, cwd = WEB) =>
  new Promise((resolve) => {
    const write = sink;
    const child = spawn(cmd, args, {
      cwd,
      stdio: write ? ['inherit', 'pipe', 'pipe'] : 'inherit',
      // Piped, the tools would drop their colors on the live output.
      env: { ...process.env, ...(write ? { FORCE_COLOR: process.env.FORCE_COLOR ?? '1' } : {}), ...env },
    });
    if (write) {
      child.stdout.on('data', (b) => (process.stdout.write(b), write(b)));
      child.stderr.on('data', (b) => (process.stderr.write(b), write(b)));
    }
    child.on('error', (e) => {
      console.error(e);
      resolve(false);
    });
    child.on('close', (code) => resolve(code === 0));
  });

// Through the npm that launched this one: `npm.cmd` cannot be spawned without a shell.
export const npmRun = (script, cwd = WEB) =>
  run(process.execPath, [process.env.npm_execpath ?? 'npm', 'run', script], {}, cwd);

const ASTRA = join(WEB, '../engine-astra');

/** Null when `cargo` runs here, else what is missing. rustup installs the pinned toolchain on first use. */
export const cargoProblem = () =>
  spawnSync('cargo', ['--version'], { stdio: 'ignore' }).status === 0 ? null : 'No `cargo` on the PATH.';

/** The astra kernel's own check, as the CI `astra` job runs it: rustfmt, clippy, then `cargo test`. */
export const astraSteps = [() => npmRun('check', ASTRA)];

const filesIn = (dir, ext, out = []) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) filesIn(full, ext, out);
    else if (entry.endsWith(ext)) out.push(full);
  }
  return out;
};

/** Steps of `npm run check`: housekeeping, coverage, the repo checks and desktop OpenRocket's. `work` is an empty scratch folder the caller removes. */
export const extraSteps = (work) => {
  const samples = join(work, 'samples');
  return [
    ['format', () => npmRun('format:check')],
    ['spell', () => npmRun('spell')],
    ['knip', () => npmRun('knip')],
    ['dupes', () => npmRun('dupes')],
    ['coverage', () => run(process.execPath, [VITEST, 'run', '--coverage'])],
    ['repo', () => run(process.execPath, [VITEST, 'run', 'tests/repo'], { REPO_CHECKS: '1' })],
    [
      'samples',
      () =>
        run(process.execPath, [VITEST, 'run', 'tests/services/files/orkDesktopSamples.test.ts'], {
          ORK_SAMPLES_DIR: samples,
        }),
    ],
    [
      'desktop',
      () =>
        run(process.execPath, [
          'scripts/check-ork-opens.mjs',
          ...filesIn(samples, '.ork'),
          ...filesIn(samples, '.rkt'),
        ]),
    ],
    ['fields', () => run(process.execPath, ['scripts/check-desktop-fields.mjs', samples])],
    [
      'helpers',
      () =>
        run('javac', [
          '-cp',
          engineBuild().cp,
          '-d',
          join(work, 'classes'),
          ...filesIn(join(WEB, 'scripts'), '.java'),
          join(WEB, '../engine-java/src/api/java/api/ComponentFields.java'),
        ]),
    ],
  ];
};
