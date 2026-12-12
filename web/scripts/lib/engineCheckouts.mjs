// The engine checkouts a script or test reads source from: the app itself loads only the engines' released .wasm files.
// ENGINE_JAVA / ENGINE_ASTRA name a checkout; unset, the repo beside the simulator is used when it is there.
import { statSync } from 'node:fs';
import { resolve } from 'node:path';

// A path, not a URL: under jsdom `URL` is jsdom's, which fileURLToPath refuses.
/** The folder holding the simulator checkout, where the engine repos sit beside it. */
const BESIDE = resolve(import.meta.dirname, '../../../..');

/** @param {string} path */
const isDirectory = (path) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

/**
 * The checkout named by `variable`, else the sibling `name` beside the simulator, else null.
 * @param {string} variable
 * @param {string} name
 * @returns {string | null}
 */
function checkout(variable, name) {
  const set = process.env[variable];
  if (set) {
    const dir = resolve(set);
    if (!isDirectory(dir)) throw new Error(`${variable} is set to ${set}, which is not a directory.`);
    return dir;
  }
  const sibling = resolve(BESIDE, name);
  return isDirectory(sibling) ? sibling : null;
}

/**
 * The engine-java checkout: ENGINE_JAVA, else `<simulator>/../engine-java`, else null.
 * @returns {string | null}
 */
export const engineJavaDir = () => checkout('ENGINE_JAVA', 'engine-java');

/**
 * The engine-astra checkout: ENGINE_ASTRA, else `<simulator>/../engine-astra`, else null.
 * @returns {string | null}
 */
export const engineAstraDir = () => checkout('ENGINE_ASTRA', 'engine-astra');

/**
 * The checkout from `find`, or exits naming `variable` when there is none: for a script that cannot run without one.
 * @param {() => string | null} find
 * @param {string} variable
 * @param {string} name
 * @returns {string}
 */
function required(find, variable, name) {
  const dir = find();
  if (dir) return dir;
  console.error(
    `No ${name} checkout found. Clone it beside the simulator (${resolve(BESIDE, name)}) or set ${variable} to its folder.`,
  );
  process.exit(2);
}

/** @returns {string} the engine-java checkout, or exits with a message naming ENGINE_JAVA */
export const requireEngineJava = () => required(engineJavaDir, 'ENGINE_JAVA', 'engine-java');

/** @returns {string} the engine-astra checkout, or exits with a message naming ENGINE_ASTRA */
export const requireEngineAstra = () => required(engineAstraDir, 'ENGINE_ASTRA', 'engine-astra');
