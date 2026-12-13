// The engine build files the app loads, where each goes in web/, the npm packages the releases ship them in, and the
// versions of the installed releases.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB = resolve(fileURLToPath(new URL('../..', import.meta.url)));

/**
 * Where each engine file goes in web/. The JS build is imported by the app's source, so Vite bundles it; the
 * WebAssembly builds are fetched at run time from public/.
 * @type {Record<string, string>}
 */
export const DESTINATION = {
  'astra-kernel.wasm': 'public/engine/astra-kernel.wasm',
  'openrocket-engine.wasm': 'public/engine/openrocket-engine.wasm',
  'openrocket-engine.wasm-runtime.js': 'public/engine/openrocket-engine.wasm-runtime.js',
  'openrocket-engine.mjs': 'src/engine/vendor/openrocket-engine.mjs',
};

/**
 * Each engine's npm package: the tarball its GitHub release ships, which package.json names by URL so `npm ci`
 * installs it. A package holds its engine's files in dist/, as the engine checkout's own build does.
 */
export const PACKAGES = { astra: 'astrarocket-engine-astra', java: 'astrarocket-engine' };

/**
 * The installed package's folder; throws when `npm ci` has not installed it.
 * @param {string} name
 */
export function installedPackage(name) {
  const dir = join(WEB, 'node_modules', name);
  if (!existsSync(join(dir, 'package.json'))) {
    throw new Error(`${name} is not installed. Run \`npm ci\` in web/ (package.json names its release).`);
  }
  return dir;
}

/**
 * @typedef {{ repo: string, ref: string, date: string, describe: string }} OpenRocketBuild
 * @typedef {{ astra: { version: string }, java: { version: string, openrocket: OpenRocketBuild } }} EngineVersions
 */

/** @param {string} dir */
const versionOf = (dir) => {
  const version = /** @type {{ version?: string }} */ (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')))
    .version;
  if (!version) throw new Error(`no version in ${dir}/package.json`);
  return version;
};

/**
 * The versions of the installed engine releases (each package's own; astra's release sets it from its Cargo.toml),
 * and the OpenRocket build engine-java is extracted from (its packaged extract/UPSTREAM's `key = value` lines).
 * @returns {EngineVersions}
 */
export function readEngineVersions() {
  const astraDir = installedPackage(PACKAGES.astra);
  const javaDir = installedPackage(PACKAGES.java);
  const upstream = new Map(
    readFileSync(join(javaDir, 'extract', 'UPSTREAM'), 'utf8')
      .split('\n')
      .map((line) => /^(\w+)\s*=\s*(\S+)/.exec(line))
      .filter((m) => m !== null)
      .map((m) => [m[1], m[2]]),
  );
  const field = (/** @type {string} */ key) => {
    const value = upstream.get(key);
    if (!value) throw new Error(`${javaDir}/extract/UPSTREAM has no \`${key}\` line`);
    return value;
  };
  return {
    astra: { version: versionOf(astraDir) },
    java: {
      version: versionOf(javaDir),
      openrocket: { repo: field('repo'), ref: field('ref'), date: field('date'), describe: field('describe') },
    },
  };
}
