// The app's one door to the physics (docs/ENGINE_PROPOSAL.md). `engine()` hands every call to the backend the
// preference chose at load: OpenRocket, astra, or in development the compare backend (OpenRocket, checked against
// astra). astra never falls back to OpenRocket. Each OpenRocket call reads the adapter's binding at call time, so a
// test that mocks the adapter still reaches its stub.
import { nsKey } from '../services/storage/storageKeys';
import { readLocalText, writeLocalText } from '../services/storage/localPref';
import {
  OpenRocketDesign,
  checkExpressions,
  engineActive,
  engineRetryCanRecover,
  initEngine,
  kernelLengthUnit,
  motorSimilarity,
  motorStatistics,
  resetEngine,
  resetEngineInit,
  setKernelLengthUnit,
  setKernelRogersKbf,
  setKernelStubbyNoseFloor,
  setKernelSupersonicAero,
  standardPressurePa,
} from './backends/openrocket/openRocketEngine';
import type { BackendPref, EngineBackend } from './contract';
import { batchBySimulating } from './batch';
import { astraBackend } from './backends/astra';
import { compareBackend } from './backends/compare';

export const ENGINE_PREF_KEY = nsKey('engine');

/** `wasm` and `js` are the older names; links and stored preferences that use them keep working. */
const ALIASES: Record<string, BackendPref> = {
  auto: 'auto',
  'or-wasm': 'or-wasm',
  'or-js': 'or-js',
  astra: 'astra',
  wasm: 'or-wasm',
  js: 'or-js',
};

/** What Settings offers, in its order; `compare` is development only and never offered. */
export const SELECTABLE_BACKENDS = ['auto', 'or-wasm', 'or-js', 'astra'] as const satisfies readonly BackendPref[];
export type SelectableBackend = (typeof SELECTABLE_BACKENDS)[number];

export function parseBackendPref(raw: string | null | undefined): BackendPref | null {
  if (raw === 'compare') return import.meta.env.DEV ? 'compare' : null;
  return raw ? (ALIASES[raw] ?? null) : null;
}

/**
 * The stored preference as it stands now, else auto. Settings is the only way to choose; the address never picks
 * the engine. Main thread only: a worker has no `localStorage`. What the page runs on is `pageBackendPref()`.
 */
export function backendPref(): BackendPref {
  return parseBackendPref(readLocalText(ENGINE_PREF_KEY)) ?? 'auto';
}

let pagePref: BackendPref | null = null;

/**
 * The preference this page loaded its backend with, read once. The sim workers, the result keys and the Settings
 * picker read this, not storage: another tab's choice, or a switch whose reload was canceled, changes the stored
 * preference but not the backend this page runs, and only the next load takes it up.
 */
export function pageBackendPref(): BackendPref {
  return (pagePref ??= backendPref());
}

/** The stored setting Settings writes. False when the browser refuses to store it. */
export function storeBackendPref(pref: SelectableBackend): boolean {
  return writeLocalText(ENGINE_PREF_KEY, pref);
}

const openRocketBackend: EngineBackend = {
  load: async (onStatus, pref = pageBackendPref()) => {
    const loaded = await initEngine(onStatus, pref === 'or-js' ? 'js' : pref === 'or-wasm' ? 'wasm' : 'auto');
    return loaded === 'wasm' ? 'or-wasm' : 'or-js';
  },
  resetLoad: () => resetEngineInit(),
  retryCanRecover: () => engineRetryCanRecover(),
  ready: () => engineActive(),
  // A loaded OpenRocket engine is never dropped.
  onLost: () => () => undefined,
  setLengthUnit: (symbol) => setKernelLengthUnit(symbol),
  lengthUnit: () => kernelLengthUnit(),
  setRogersKbfDefault: (enabled) => setKernelRogersKbf(enabled),
  setSupersonicAeroDefault: (enabled) => setKernelSupersonicAero(enabled),
  setStubbyNoseFloorDefault: (enabled) => setKernelStubbyNoseFloor(enabled),
  build: (tree) => OpenRocketDesign.buildTree(tree),
  reset: () => resetEngine(),
  runBatch: (design, request) => batchBySimulating(design, request),
  checkExpressions: (list) => checkExpressions(list),
  standardPressurePa: (altitudeM) => standardPressurePa(altitudeM),
  motorSimilarity: (a, b) => motorSimilarity(a, b),
  motorStatistics: (curve) => motorStatistics(curve),
};

/** What astra must match in compare mode: the slice it serves agrees with OpenRocket to rounding. */
const COMPARE_BANDS = [['*', { rel: 1e-12, abs: 1e-15 }]] as const;

function pick(pref: BackendPref): EngineBackend {
  if (pref === 'compare') {
    return compareBackend(openRocketBackend, astraBackend, COMPARE_BANDS, (method, diffs) =>
      console.warn(`[engine compare] ${method}: ${diffs.length} difference(s)`, diffs.slice(0, 8)),
    );
  }
  return pref === 'astra' ? astraBackend : openRocketBackend;
}

let current: EngineBackend = openRocketBackend;

const selected: EngineBackend = {
  load: (onStatus, pref = pageBackendPref()) => {
    pagePref = pref;
    current = pick(pref);
    return current.load(onStatus, pref);
  },
  resetLoad: () => current.resetLoad(),
  retryCanRecover: () => current.retryCanRecover(),
  ready: () => current.ready(),
  onLost: (listener) => current.onLost(listener),
  setLengthUnit: (symbol) => current.setLengthUnit(symbol),
  lengthUnit: () => current.lengthUnit(),
  setRogersKbfDefault: (enabled) => current.setRogersKbfDefault(enabled),
  setSupersonicAeroDefault: (enabled) => current.setSupersonicAeroDefault(enabled),
  setStubbyNoseFloorDefault: (enabled) => current.setStubbyNoseFloorDefault(enabled),
  build: (tree) => current.build(tree),
  reset: () => current.reset(),
  runBatch: (design, request) => current.runBatch(design, request),
  checkExpressions: (list) => current.checkExpressions(list),
  standardPressurePa: (altitudeM) => current.standardPressurePa(altitudeM),
  motorSimilarity: (a, b) => current.motorSimilarity(a, b),
  motorStatistics: (curve) => current.motorStatistics(curve),
};

export function engine(): EngineBackend {
  return selected;
}
