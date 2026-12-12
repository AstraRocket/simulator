import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { engineJavaDir, requireEngineJava } from './engineCheckouts.mjs';

/**
 * The build engine-java's `npm run openrocket:build` makes (engine-java/build-openrocket.mjs), in the checkout `dir`.
 * Gitignored there.
 */
const engineBuildDir = (dir) => join(dir, '.openrocket-build');
// Written by engine-java/build-openrocket.mjs, which holds the same path.
const CLASSPATH_FILE = 'build/classpath.txt';

/**
 * The parts files the build packs into its library: `database/` (the submodule's `.orc`) and `internal/`.
 * Exits without a checkout.
 */
export const engineComponents = () =>
  join(engineBuildDir(requireEngineJava()), 'core/build/resources/main/datafiles/components');

/** The parts database at the commit the engine's OpenRocket pins as its submodule. Exits without a checkout. */
export const enginePartsDatabase = () =>
  join(engineBuildDir(requireEngineJava()), 'core/resources-src/datafiles/openrocket-database/orc');

/** The commit the engine is extracted from. `extract/UPSTREAM` is the only copy of it. */
function upstreamPin(dir) {
  const text = readFileSync(join(dir, 'extract/UPSTREAM'), 'utf8');
  const field = (name) => text.match(new RegExp(`^${name}\\s*=\\s*(\\S+)`, 'm'))?.[1];
  return { repo: field('repo'), ref: field('ref') };
}

/** The catalogs and the desktop checks follow the engine's own commit, so a build of any other commit is refused. */
export function engineBuild() {
  const dir = requireEngineJava();
  const problem = engineBuildProblem();
  if (problem) {
    console.error(`${problem}\nRun: npm run openrocket:build`);
    process.exit(2);
  }
  const list = join(engineBuildDir(dir), 'core', CLASSPATH_FILE);
  return { cp: readFileSync(list, 'utf8').trim(), label: `OpenRocket ${upstreamPin(dir).ref.slice(0, 9)}` };
}

export function engineBuildProblem() {
  const dir = engineJavaDir();
  if (!dir) return 'No engine-java checkout found: clone it beside the simulator or set ENGINE_JAVA to its folder.';
  const build = engineBuildDir(dir);
  if (!existsSync(join(build, 'core', CLASSPATH_FILE))) {
    return `No build of the engine's OpenRocket at ${build}.`;
  }
  const { ref } = upstreamPin(dir);
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: build, encoding: 'utf8' }).trim();
  return head === ref ? null : `${build} is at ${head}, but the engine is pinned to ${ref}.`;
}

export function runDumper({ cp, javaSrc, className }) {
  const work = mkdtempSync(join(tmpdir(), 'or-digests-'));
  try {
    execFileSync('javac', ['-cp', cp, '-d', work, javaSrc], { stdio: 'inherit' });
    const out = join(work, 'dump.tsv');
    const log = execFileSync('java', ['-cp', `${cp}${delimiter}${work}`, className, out], { encoding: 'utf8' });
    process.stdout.write(`  ${log.trim()}\n`);
    // On Windows a stray \r would ride into the last field, the digest.
    return readFileSync(out, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((l) => l.split('\t'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
