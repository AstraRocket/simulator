#!/usr/bin/env node
// Copies the engine builds the app loads from the engine checkouts' dist/ folders into web/ (DESTINATION in
// engineFiles.mjs), and writes each engine's version, and the OpenRocket build engine-java extracts from, into
// engines.json for the About dialog and the docs. The copied files are committed: CI and the deploy use them as they
// are. Build each engine in its own checkout first (`npm run build` there).
//   npm run engines
// ENGINE_ASTRA / ENGINE_JAVA name a checkout; unset, the folder beside the simulator is used (engineCheckouts.mjs).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { DESTINATION, PINS, WEB } from './lib/engineFiles.mjs';
import { requireEngineAstra, requireEngineJava } from './lib/engineCheckouts.mjs';

const astraDir = requireEngineAstra();
const javaDir = requireEngineJava();

/**
 * @param {string} dir
 * @param {string[]} files
 */
function copy(dir, files) {
  for (const file of files) {
    const src = join(dir, 'dist', file);
    if (!existsSync(src)) {
      console.error(`copy-engines: ${src} is missing. Run \`npm run build\` in ${dir} first.`);
      process.exit(1);
    }
    const dest = join(WEB, DESTINATION[file]);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    console.log(`copy-engines: ${src} -> ${DESTINATION[file]}`);
  }
}

copy(astraDir, ['astra-kernel.wasm']);
copy(javaDir, ['openrocket-engine.mjs', 'openrocket-engine.wasm', 'openrocket-engine.wasm-runtime.js']);

// The [package] version in kernel/Cargo.toml, the kernel's only copy of it.
const cargo = readFileSync(join(astraDir, 'kernel', 'Cargo.toml'), 'utf8');
const astraVersion = /^\[package\][^[]*?^version\s*=\s*"([^"]+)"/ms.exec(cargo)?.[1];
if (!astraVersion) throw new Error(`copy-engines: no [package] version in ${astraDir}/kernel/Cargo.toml`);

const javaVersion = /** @type {{ version?: string }} */ (
  JSON.parse(readFileSync(join(javaDir, 'package.json'), 'utf8'))
).version;
if (!javaVersion) throw new Error(`copy-engines: no version in ${javaDir}/package.json`);

// extract/UPSTREAM's `key = value` lines: the OpenRocket commit engine-java is extracted from.
const upstream = new Map(
  readFileSync(join(javaDir, 'extract', 'UPSTREAM'), 'utf8')
    .split('\n')
    .map((line) => /^(\w+)\s*=\s*(\S+)/.exec(line))
    .filter((m) => m !== null)
    .map((m) => [m[1], m[2]]),
);
const field = (/** @type {string} */ key) => {
  const value = upstream.get(key);
  if (!value) throw new Error(`copy-engines: ${javaDir}/extract/UPSTREAM has no \`${key}\` line`);
  return value;
};

/** @type {import('./lib/engineFiles.mjs').EngineVersions} */
const versions = {
  astra: { version: astraVersion },
  java: {
    version: javaVersion,
    openrocket: { repo: field('repo'), ref: field('ref'), date: field('date'), describe: field('describe') },
  },
};
writeFileSync(PINS, `${JSON.stringify(versions, null, 2)}\n`);
console.log(`copy-engines: astra ${astraVersion}, engine-java ${javaVersion} -> engines.json`);
