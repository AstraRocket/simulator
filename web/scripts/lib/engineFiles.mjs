// The engine build files the app loads, where each goes in web/, and engines.json, the versions copy-engines.mjs
// records with them.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const PINS = join(WEB, 'engines.json');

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
 * @typedef {{ repo: string, ref: string, date: string, describe: string }} OpenRocketBuild
 * @typedef {{ astra: { version: string }, java: { version: string, openrocket: OpenRocketBuild } }} EngineVersions
 */

/** @returns {EngineVersions} */
export const readPins = () => /** @type {EngineVersions} */ (JSON.parse(readFileSync(PINS, 'utf8')));
