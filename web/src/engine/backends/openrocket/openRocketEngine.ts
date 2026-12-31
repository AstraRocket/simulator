// Engine units: SI and radians, except launchLatitude/launchLongitude in degrees.
// Must stay the first import: TeaVM reads its stdout/stderr sinks once at evaluation.
import './kernelLogSink.js';
import { declaredLength, readStreamWithProgress } from '../../../services/app/fetchProgress';
import { errorMessage } from '../../../services/app/errorMessage';
import { KeyedError } from '../../../i18n/keyedError';
import type { CustomExpression, ExpressionFault } from '../../../services/flight/customExpressions';
import { curveProblem } from '../../../services/motors/motorCurve';
import { AstraOnlyOptionError, refuseAstraOnlyOptions } from '../../astraOnly';
import { withoutNoneSections } from '../../noneSection';
import { withEngineMassTypes } from '../../appMassTypes';
import { withoutProtuberances } from '../../protuberances';
import type { EngineDesign, EngineLoadStatus } from '../../contract';
import {
  PLUGGED_DELAY,
  type AeroModelId,
  type AeroSweep,
  type AeroSweepOptions,
  type ComponentInfo,
  type ComponentMass,
  type FlightResult,
  type FlightSeries,
  type IgnitionEvent,
  type MotorSpec,
  type MotorStatistics,
  type RocketTree,
  type SimulationOptions,
  type StaticInfo,
} from '../../types';

// The OpenRocket backend (TeaVM, WASM-GC or JS). The app reaches it only through `engine/backend.ts`.

// In web/public/ so Vite serves them verbatim: import-analysis warns on the loader's dynamic imports.
const WASM_URL = `${import.meta.env.BASE_URL}engine/openrocket-engine.wasm`;
const WASM_RUNTIME_URL = `${import.meta.env.BASE_URL}engine/openrocket-engine.wasm-runtime.js`;

type EngineApi = typeof import('../../vendor/openrocket-engine.mjs');
let active: EngineApi | null = null;
let initPromise: Promise<'wasm' | 'js'> | null = null;

const envelopeText = (err: unknown): string => (typeof err === 'string' ? err : JSON.stringify(err));

/** Throws until initEngine() resolves; the app mounts first, so main-thread callers check `engineStore.phase`. */
function eng(): EngineApi {
  if (!active) {
    throw new KeyedError('errors.engine.notReady');
  }
  return active;
}

export function engineActive(): boolean {
  return active !== null;
}

export function __setEngineForTests(stub: Partial<EngineApi> | null): void {
  active = stub as EngineApi | null;
  engineGeneration++;
}

/** Bumped on every handle-table reset, so a stale design fails instead of addressing a reused handle. */
let engineGeneration = 0;

export class StaleDesignError extends KeyedError {
  constructor() {
    super('errors.engine.staleDesign');
    this.name = 'StaleDesignError';
  }
}

/**
 * Void and primitive exports throw a raw `JavaError` on both targets (JS and WASM-GC).
 * Keyed so the wrapper sentence is in the user's language; the engine's own detail stays as written.
 */
export class EngineCallError extends KeyedError {
  readonly engineCause: unknown;
  readonly cause: unknown;

  constructor(
    readonly operation: string,
    engineCause: unknown,
  ) {
    const detail = errorMessage(engineCause);
    super('errors.engine.callFailed', { operation, detail: detail || '(no message)' });
    this.name = 'EngineCallError';
    this.engineCause = engineCause;
    // Not `{ cause }`: the ES2020 lib has no Error options bag.
    this.cause = engineCause;
  }
}

function callEngine<T>(operation: string, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof KeyedError) throw e;
    throw new EngineCallError(operation, e);
  }
}

function parseEnvelope<T>(operation: string, raw: string, expectArray = false): T {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new EngineCallError(operation, new Error(`reply is not JSON: ${String(raw).slice(0, 120)}`));
  }
  if (expectArray) {
    if (Array.isArray(parsed)) return parsed as T;
    const err = (parsed as { error?: unknown } | null)?.error;
    throw new EngineCallError(operation, new Error(err ? envelopeText(err) : 'unexpected reply shape'));
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new EngineCallError(operation, new Error(`unexpected reply shape: ${String(raw).slice(0, 120)}`));
  }
  const err = (parsed as { error?: unknown }).error;
  if (err) throw new EngineCallError(operation, new Error(envelopeText(err)));
  return parsed as T;
}

/** Not retryable: the specifier must stay static for the bundler, so the module registry caches the failure. */
async function loadJsEngine(): Promise<EngineApi> {
  return await import('../../vendor/openrocket-engine.mjs');
}

/**
 * A distinct url, or the browser coalesces the `<script>` onto the stalled request.
 * The precache must ignore `retry` (`ignoreURLParametersMatching` in vite.config.ts).
 */
export function retryUrl(url: string, attempt: number): string {
  return attempt === 0 ? url : `${url}${url.includes('?') ? '&' : '?'}retry=${attempt}`;
}

function attemptUrl(url: string): string {
  return retryUrl(url, initAttempt);
}

/** Counted from the last byte, so a slow but moving link is not cut off. */
export const WASM_STALL_MS = 20_000;

interface StallWatch {
  signal: AbortSignal;
  poke(): void;
  stop(): void;
}

function stallWatch(ms: number): StallWatch {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const poke = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ctl.abort(new Error(`WASM download stalled for ${ms} ms`)), ms);
  };
  poke();
  return { signal: ctl.signal, poke, stop: () => clearTimeout(timer) };
}

function loadWasmRuntime(signal: AbortSignal): Promise<void> {
  const g = globalThis as unknown as { TeaVM?: { wasmGC?: unknown } };
  if (g.TeaVM?.wasmGC) return Promise.resolve();
  // A Worker has no <script>, and Vite won't serve /public via import(), so go through a Blob URL.
  if (typeof document === 'undefined') {
    return fetch(attemptUrl(WASM_RUNTIME_URL), { signal })
      .then((r) => {
        if (!r.ok) throw new Error(`WASM-GC runtime fetch failed (${r.status})`);
        return r.text();
      })
      .then(async (src) => {
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        try {
          await import(/* @vite-ignore */ url);
        } finally {
          URL.revokeObjectURL(url);
        }
      });
  }
  return new Promise<void>((resolve, reject) => {
    // A <script> cannot be aborted, so a stall rejects the wait instead.
    if (signal.aborted) return reject(signal.reason as Error);
    signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
    const s = document.createElement('script');
    s.src = attemptUrl(WASM_RUNTIME_URL);
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('WASM-GC runtime failed to load'));
    document.head.appendChild(s);
  });
}

/** Works only because `load()` runs `installImports` after building its default `teavmConsole`. */
function installKernelConsole(imports: Record<string, unknown>): void {
  const g = globalThis as Record<string, unknown>;
  const pump = (globalName: string) => {
    let buf = '';
    return (c: number) => {
      if (c === 10) {
        const custom = g[globalName];
        if (typeof custom === 'function') (custom as (s: string) => void)(buf);
        buf = '';
      } else {
        buf += String.fromCharCode(c);
      }
    };
  };
  imports.teavmConsole = {
    putcharStdout: pump('$rt_putStdoutCustom'),
    putcharStderr: pump('$rt_putStderrCustom'),
  };
}

/** `null`: a failed or stalled load a retry can recover. */
async function tryLoadWasm(onStatus?: (s: EngineLoadStatus) => void): Promise<EngineApi | 'unsupported' | null> {
  if (typeof WebAssembly !== 'object' || typeof WebAssembly.compileStreaming !== 'function') {
    return 'unsupported';
  }
  const watch = stallWatch(WASM_STALL_MS);
  try {
    await loadWasmRuntime(watch.signal);
    watch.poke();
    const wasmGC = (
      globalThis as unknown as {
        TeaVM?: { wasmGC?: { load(src: ArrayBuffer, options?: unknown): Promise<{ exports: unknown }> } };
      }
    ).TeaVM?.wasmGC;
    if (!wasmGC?.load) return null;
    // Passing load() an ArrayBuffer sidesteps the runtime's Node-vs-browser detection.
    const res = await fetch(attemptUrl(WASM_URL), { signal: watch.signal });
    if (!res.ok) return null;
    watch.poke();
    const streamed = res.body
      ? await readStreamWithProgress(res.body, declaredLength(res), (p) => {
          watch.poke();
          onStatus?.({ phase: 'downloading', ...p });
        })
      : null;
    // readStreamWithProgress always allocates a plain (unshared) ArrayBuffer.
    const bytes = streamed ? (streamed.buffer as ArrayBuffer) : await res.arrayBuffer();
    watch.stop();
    onStatus?.({ phase: 'starting' });
    const teavm = await wasmGC.load(bytes, { installImports: installKernelConsole });
    const exports = teavm.exports as EngineApi;
    if (typeof exports.buildRocket !== 'function') return 'unsupported';
    return exports;
  } catch (e) {
    console.warn('[engine] WASM-GC unavailable, using the JS engine.', e);
    // A compile or link failure (no WASM-GC) repeats on every attempt.
    return e instanceof WebAssembly.CompileError || e instanceof WebAssembly.LinkError ? 'unsupported' : null;
  } finally {
    watch.stop();
  }
}

let jsOnly = false;

export function engineRetryCanRecover(): boolean {
  return !jsOnly;
}

/** Which TeaVM target to load; `auto` and `wasm` both try WASM-GC first and fall back to JS. */
export type KernelTarget = 'wasm' | 'js' | 'auto';

/** Bumped by {@link resetEngineInit} so an abandoned load cannot install itself later. */
let initAttempt = 0;

export function initEngine(
  onStatus?: (s: EngineLoadStatus) => void,
  target: KernelTarget = 'auto',
): Promise<'wasm' | 'js'> {
  if (!initPromise) {
    const mine = initAttempt;
    initPromise = (async () => {
      const wasm = target === 'js' ? 'unsupported' : await tryLoadWasm(onStatus);
      if (wasm === 'unsupported') jsOnly = true;
      else if (wasm) {
        if (mine === initAttempt) {
          active = wasm;
          active.setLengthUnit(lengthUnit);
        }
        return 'wasm';
      }
      onStatus?.({ phase: 'downloading', loaded: 0, total: null });
      const js = await loadJsEngine();
      if (mine === initAttempt) {
        active = js;
        active.setLengthUnit(lengthUnit);
      }
      onStatus?.({ phase: 'starting' });
      return 'js';
    })();
  }
  return initPromise;
}

/** A rejected or stalled `initPromise` never clears itself. */
export function resetEngineInit(): void {
  initAttempt++;
  initPromise = null;
  active = null;
  engineGeneration++;
}

const toKernelDelay = (d: number): number => (d >= PLUGGED_DELAY ? Infinity : d);

/** The bridge refuses a bad curve in untranslated English, and takes a NaN delay without a word; this names the value. */
function assertFiniteCurve(motor: MotorSpec): void {
  const problem = curveProblem(motor);
  if (problem) throw new KeyedError(problem.key, problem.values);
}

export class OpenRocketDesign implements EngineDesign {
  private readonly rawHandle: number;
  private readonly generation: number;

  private constructor(handle: number) {
    this.rawHandle = handle;
    this.generation = engineGeneration;
  }

  private get handle(): number {
    if (this.generation !== engineGeneration) throw new StaleDesignError();
    return this.rawHandle;
  }

  static buildTree(tree: RocketTree): OpenRocketDesign {
    const handle = callEngine('buildRocket', () =>
      eng().buildRocket(JSON.stringify(withEngineMassTypes(withoutNoneSections(withoutProtuberances(tree))))),
    );
    const design = new OpenRocketDesign(handle);
    if (rogersKbf) design.setRogersKbf(true);
    if (supersonicAero) design.setSupersonicAero(true);
    if (stubbyNoseFloor) design.setStubbyNoseFloor(true);
    return design;
  }

  /** OpenRocket flies only its own model: every switch off. */
  setAeroModel(model: AeroModelId): void {
    if (model !== 'openrocket') throw new AstraOnlyOptionError('aeroModel');
    this.setRogersKbf(false);
    this.setSupersonicAero(false);
    this.setStubbyNoseFloor(false);
  }

  /** Per handle; the bridge reads it each time it builds the aerodynamic calculators. */
  setRogersKbf(enabled: boolean): void {
    callEngine('setRogersModifiedBarrowman', () => eng().setRogersModifiedBarrowman(this.handle, enabled));
  }

  /** Per handle, as Rogers Kbf. */
  setSupersonicAero(enabled: boolean): void {
    callEngine('setSupersonicAero', () => eng().setSupersonicAero(this.handle, enabled));
  }

  /** Per handle, as Rogers Kbf. */
  setStubbyNoseFloor(enabled: boolean): void {
    callEngine('setStubbyNoseDrag', () => eng().setStubbyNoseDrag(this.handle, enabled));
  }

  setMotorById(componentId: string, motor: MotorSpec): void {
    assertFiniteCurve(motor);
    callEngine('setMotorById', () =>
      eng().setMotorById(
        this.handle,
        componentId,
        motor.designation,
        motor.diameter,
        motor.length,
        motor.times,
        motor.thrusts,
        motor.masses,
        motor.cgX,
        toKernelDelay(motor.ejectionDelay),
      ),
    );
    // Its own exit, as desktop's MotorConfiguration holds it. An engine release before 0.4.0 has no such export, so
    // there the motor flies without one.
    const own = motor.nozzleExitDiameter;
    const setNozzle = eng().setMotorNozzleById;
    if (setNozzle && own !== undefined && Number.isFinite(own) && own > 0) {
      callEngine('setMotorNozzleById', () => setNozzle(this.handle, componentId, own));
    }
    // Its published throat, which only the MMRocket model's tail-off reads. An engine release before 0.5.0 has no such
    // export, so there the motor's nozzle terms stop in one step at burnout.
    const throat = motor.publishedNozzleThroat;
    const setThroat = eng().setMotorThroatById;
    if (setThroat && throat !== undefined && Number.isFinite(throat) && throat > 0) {
      callEngine('setMotorThroatById', () => setThroat(this.handle, componentId, throat));
    }
  }

  setStageActiveById(componentId: string, active: boolean): void {
    callEngine('setStageActiveById', () => eng().setStageActiveById(this.handle, componentId, active));
  }

  /** Call after setMotorById. */
  setMotorIgnitionById(componentId: string, event: IgnitionEvent, delayS = 0): void {
    // An Infinity delay would write `"time":Infinity` into the result JSON.
    if (!Number.isFinite(delayS)) {
      throw new EngineCallError('setMotorIgnitionById', new Error(`delayS must be finite, got ${delayS}`));
    }
    callEngine('setMotorIgnitionById', () => eng().setMotorIgnitionById(this.handle, componentId, event, delayS));
  }

  /** The first three stages, in order: each one's structure mass alone, and the structure CG of the stack from the sustainer through it. */
  stageFigures(): { mass: number; stackCg: number }[] {
    const raw = callEngine('stageFigures', () => eng().getRockSimStageFigures(this.handle));
    return parseEnvelope<{ stages: { mass: number; stackCg: number }[] }>('stageFigures', raw).stages;
  }

  dryMass(groundedStageIds: readonly string[]): number {
    const raw = callEngine('dryMass', () => eng().getDryMass(this.handle, JSON.stringify(groundedStageIds)));
    return parseEnvelope<{ mass: number }>('dryMass', raw).mass;
  }

  staticInfo(): StaticInfo {
    const raw = callEngine('staticInfo', () => eng().getStaticInfo(this.handle));
    return parseEnvelope<StaticInfo>('staticInfo', raw);
  }

  componentInfo(componentId: string): ComponentInfo {
    const raw = callEngine('componentInfo', () => eng().getComponentInfo(this.handle, componentId));
    return parseEnvelope<ComponentInfo>('componentInfo', raw);
  }

  aeroSweep(options: AeroSweepOptions = {}): AeroSweep {
    const raw = callEngine('aeroSweep', () =>
      eng().getAeroSweep(
        this.handle,
        JSON.stringify({
          machMin: options.machMin ?? 0.05,
          machMax: options.machMax ?? 3.0,
          machStep: options.machStep ?? 0.05,
          aoaDeg: options.aoaDeg ?? 0,
          thetaDeg: options.thetaDeg ?? 0,
          rollRate: options.rollRate ?? 0,
          machAlt: options.machAlt,
        }),
      ),
    );
    return parseEnvelope<AeroSweep>('aeroSweep', raw);
  }

  worstThetaDeg(mach = 0.3, aoaDeg = 0): number {
    return callEngine('getWorstThetaDeg', () => eng().getWorstThetaDeg(this.handle, mach, aoaDeg));
  }

  componentMasses(): ComponentMass[] {
    const raw = callEngine('componentMasses', () => eng().getComponentMasses(this.handle));
    return parseEnvelope<ComponentMass[]>('componentMasses', raw, true);
  }

  simulate(options: SimulationOptions = {}): FlightResult {
    refuseAstraOnlyOptions(options);
    if (options.aeroModel !== undefined) this.setAeroModel(options.aeroModel);
    const raw = callEngine('simulate', () =>
      eng().simulateJson(
        this.handle,
        JSON.stringify({
          rodLength: options.launchRodLength ?? 1.0,
          rodAngle: options.launchRodAngle ?? 0,
          rodDirection: options.launchRodDirection,
          windAverage: options.windAverage ?? 0,
          windStdDeviation: options.windStdDeviation ?? 0,
          windDirection: options.windDirection,
          windLevels: options.windLevels,
          windAltitudeReference: options.windAltitudeReference,
          geodetic: options.geodetic,
          gravityModel: options.gravityModel,
          constantGravity: options.constantGravity,
          maxAngleStep: options.maxAngleStep,
          stepper: options.stepper,
          launchAltitude: options.launchAltitude ?? 0,
          temperature: options.temperature,
          pressure: options.pressure,
          relativeHumidity: options.relativeHumidity,
          atmosphereLevels: options.atmosphereLevels,
          launchLatitude: options.launchLatitude,
          launchLongitude: options.launchLongitude,
          timeStep: options.timeStep ?? 0.05,
          maxTime: options.maxTime,
          randomSeed: options.randomSeed,
          recoverySpeedWarn: options.recoverySpeedWarn,
          mainHighSpeedWarn: options.mainHighSpeedWarn,
          mainLowSpeedWarn: options.mainLowSpeedWarn,
          guideAwareRodClearance: options.guideAwareRodClearance,
          launcher: options.launcher,
          railExitMinSpeed: options.railExitMinSpeed,
          dragLookup: options.dragLookup,
          stabilityLookup: options.stabilityLookup,
          series: options.series,
          expressions: options.expressions?.map(({ symbol, expression }) => ({ symbol, expression })),
        }),
      ),
    );
    const parsed = parseEnvelope<FlightResult>('simulate', raw);
    parsed.series = sanitizeSeries(parsed.series);
    if (parsed.branches) {
      for (const b of parsed.branches) b.series = sanitizeSeries(b.series);
    }
    if (options.expressions?.length) {
      parsed.expressions = options.expressions
        .filter((e, i, all) => parsed.series[`$${e.symbol}`] && all.findIndex((x) => x.symbol === e.symbol) === i)
        .map(({ symbol, name, unit }) => ({ symbol, name, unit }));
    }
    return parsed;
  }
}

/** What is wrong with each, in list order: one formula can use the expressions before it. */
export function checkExpressions(list: readonly CustomExpression[]): ExpressionFault[] {
  const raw = callEngine('checkExpressions', () =>
    eng().checkExpressions(
      JSON.stringify({ expressions: list.map(({ symbol, expression }) => ({ symbol, expression })) }),
    ),
  );
  return parseEnvelope<{ faults: ExpressionFault[] }>('checkExpressions', raw).faults;
}

const NAMED_SERIES = [
  'time',
  'altitude',
  'velocity',
  'acceleration',
  'mass',
  'thrust',
  'drag',
  'mach',
  'stability',
  'cpLocation',
  'cgLocation',
  'aoa',
] as const;

/** A null in `number[]` throws on `.toFixed` and reads as 0 in arithmetic; the extras keep their nulls. */
export function sanitizeSeries(series: FlightSeries): FlightSeries {
  for (const key of NAMED_SERIES) {
    const arr = series[key] as unknown[] | undefined;
    if (!Array.isArray(arr)) continue;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (typeof v !== 'number') arr[i] = NaN;
    }
  }
  return series;
}

let lengthUnit = 'cm';

/** Not formatting only: the kernel compares airframe step/gap warnings as text in this unit, as desktop does. */
export function setKernelLengthUnit(symbol: string): void {
  lengthUnit = symbol;
  active?.setLengthUnit(symbol);
}

export function kernelLengthUnit(): string {
  return lengthUnit;
}

let rogersKbf = false;

/** The aerodynamics every design built from now on reports: static CP and margin, sweeps, and flights given no `rogersKbf`. */
export function setKernelRogersKbf(enabled: boolean): void {
  rogersKbf = enabled;
}

let supersonicAero = false;

/** Likewise for supersonic aero, and flights given no `supersonicAero`. */
export function setKernelSupersonicAero(enabled: boolean): void {
  supersonicAero = enabled;
}

let stubbyNoseFloor = false;

/** Likewise for the stubby-nose floor, and flights given no `stubbyNoseFloor`. */
export function setKernelStubbyNoseFloor(enabled: boolean): void {
  stubbyNoseFloor = enabled;
}

export function standardPressurePa(altitudeM: number): number | null {
  if (!active) return null;
  return callEngine('standardPressure', () => eng().getStandardPressure(altitudeM));
}

/** 0 to 1 (desktop hides very similar curves at 0.95). Curves are `[time s, thrust N]`. */
export function motorSimilarity(a: [number, number][], b: [number, number][]): number | null {
  if (!active) return null;
  return callEngine('motorSimilarity', () =>
    eng().getMotorSimilarity(
      a.map((p) => p[0]),
      a.map((p) => p[1]),
      b.map((p) => p[0]),
      b.map((p) => p[1]),
    ),
  );
}

/** Curve is `[time s, thrust N]`. */
export function motorStatistics(curve: readonly (readonly [number, number])[]): MotorStatistics | null {
  if (!active) return null;
  try {
    const raw = callEngine('motorStatistics', () =>
      eng().getMotorStatistics(
        curve.map((p) => p[0]),
        curve.map((p) => p[1]),
      ),
    );
    return parseEnvelope<MotorStatistics>('motorStatistics', raw);
  } catch {
    return null;
  }
}

export function resetEngine(): void {
  callEngine('reset', () => eng().reset());
  engineGeneration++;
}
