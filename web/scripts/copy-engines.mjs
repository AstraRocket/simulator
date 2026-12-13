#!/usr/bin/env node
// Copies the engine builds the app loads into web/ (DESTINATION in engineFiles.mjs), from one of two places:
//   --release (postinstall)    the released engines npm installed (PACKAGES in engineFiles.mjs; their tarball URLs
//                              are in package.json). So `npm ci` puts the released engines in place.
//   npm run engines            the engine checkouts' dist/ folders, to run the app and its tests on engine work that
//                              is not released yet. Build each engine in its own checkout first (`npm run build`
//                              there). ENGINE_ASTRA / ENGINE_JAVA name a checkout; unset, the folder beside the
//                              simulator is used (engineCheckouts.mjs). The next `npm ci` puts the releases back.
// The copied files are not committed (.gitignore).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { DESTINATION, PACKAGES, WEB, installedPackage } from './lib/engineFiles.mjs';
import { requireEngineAstra, requireEngineJava } from './lib/engineCheckouts.mjs';

const release = process.argv.includes('--release');
const astraDir = release ? installedPackage(PACKAGES.astra) : requireEngineAstra();
const javaDir = release ? installedPackage(PACKAGES.java) : requireEngineJava();

/**
 * @param {string} dir
 * @param {string[]} files
 */
function copy(dir, files) {
  for (const file of files) {
    const src = join(dir, 'dist', file);
    if (!existsSync(src)) {
      console.error(
        release
          ? `copy-engines: ${src} is missing from the installed package.`
          : `copy-engines: ${src} is missing. Run \`npm run build\` in ${dir} first.`,
      );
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
