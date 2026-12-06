// The astra backend: the Rust kernel (fetched once per page or worker) and the TypeScript front end that builds designs.
// It answers only from astra, every contract read; nothing is handed to OpenRocket, and a failed kernel load fails
// the engine's load rather than falling back. Selected in Settings (docs/ENGINE_PROPOSAL.md,
// Phase 6); the compare backend and the tests use it too.
// The front end lives in engine-astra/ and imports nothing from the app but the contract's types.
import { loadKernel, type AstraKernel } from '../../../../engine-astra/ts/kernel';
import { withoutNoneSections } from '../noneSection';
import { buildAstraDesign, type AstraDesign } from '../../../../engine-astra/ts/design';
import { isLengthUnit } from '../../../../engine-astra/ts/aero/units';
import { checkExpressions } from '../../../../engine-astra/ts/expressions/expressions';
import { motorSimilarity, motorStatistics } from '../../../../engine-astra/ts/sim/motorCurve';
import type { EngineBackend, EngineDesign } from '../contract';
import type { BatchRequest, BatchSummary } from '../types';
import { errorMessage } from '../../services/app/errorMessage';

export { AstraKernelUnavailable, AstraNotImplemented } from '../../../../engine-astra/ts/design';

// In web/public/ beside the TeaVM modules; runtime-cached network first (vite.config.ts), so offline needs one visit.
const KERNEL_URL = `${import.meta.env.BASE_URL}engine/astra-kernel.wasm`;

let kernel: Promise<AstraKernel> | null = null;
let loaded: AstraKernel | null = null;
/** Bumped by each load, so a trap in a kernel already dropped drops nothing newer. */
let loads = 0;
/** Told when a trapped kernel is dropped: on the main thread, the engine store, which then waits for the reload. */
const lostListeners = new Set<() => void>();

/**
 * One kernel per page or worker. A failed load is forgotten so the next call tries again, and so is a kernel that
 * trapped (KernelTrapped): its memory may be broken, so it is dropped, `ready()` is false until a fresh one loads,
 * that load starts at once, and `onLost` listeners are told.
 */
export function loadAstraKernel(): Promise<AstraKernel> {
  if (kernel === null) {
    const load = ++loads;
    kernel = loadKernel(fetch(KERNEL_URL), { onTrap: () => dropTrapped(load) }).then(
      (k) => (loaded = k),
      (e: unknown) => {
        kernel = null;
        throw e;
      },
    );
  }
  return kernel;
}

function dropTrapped(load: number): void {
  if (load !== loads) return;
  kernel = null;
  loaded = null;
  // A failed reload is forgotten as any failed load is; the next load tries again. A listener (the engine store)
  // waits for this same load through `load` and reports its failure; a worker has none, and its next request waits.
  loadAstraKernel().catch(() => undefined);
  // After the read that trapped has thrown: a trap can come in the middle of a render, where no store may change.
  queueMicrotask(() => lostListeners.forEach((listener) => listener()));
}

/** Tests load the kernel from bytes, where there is no page to fetch it from. */
export function __setAstraKernelForTests(k: AstraKernel | null): void {
  loaded = k;
  kernel = k === null ? null : Promise.resolve(k);
}

/** OpenRocket's default display unit; setLengthUnit ignores a symbol it does not know, as OpenRocket does. */
let lengthUnit = 'cm';
let rogersKbfDefault = false;
let supersonicAeroDefault = false;
let stubbyNoseFloorDefault = false;
/** Bumped by reset: every design built before it is void. */
let generation = 0;

/** Each design this backend built, read through its reset check; runBatch flies only these. */
const builtDesigns = new WeakMap<EngineDesign, () => AstraDesign>();

/**
 * runBatch in the kernel: every sample of one design in one call, each its single flight's summary to the bit. A
 * design voided by a reset fails each sample with that message, as each sample's simulate would.
 */
function runBatch(design: EngineDesign, request: BatchRequest): BatchSummary[] {
  const live = builtDesigns.get(design);
  if (live === undefined) throw new Error('astra runs a batch only on a design astra built');
  let d: AstraDesign;
  try {
    d = live();
  } catch (e) {
    return request.samples.map(() => ({ error: errorMessage(e) }));
  }
  return d.batch(request);
}

function astraDesign(design: AstraDesign): EngineDesign {
  const built = generation;
  const live = (): AstraDesign => {
    if (built !== generation) throw new Error('This astra design was built before the last reset');
    return design;
  };
  const wrapped: EngineDesign = {
    setMotorById: (id, motor) => live().setMotorById(id, motor),
    setMotorIgnitionById: (id, event, delayS) => live().setMotorIgnitionById(id, event, delayS),
    setStageActiveById: (id, active) => live().setStageActiveById(id, active),
    setRogersKbf: (enabled) => live().setRogersKbf(enabled),
    setSupersonicAero: (enabled) => live().setSupersonicAero(enabled),
    setStubbyNoseFloor: (enabled) => live().setStubbyNoseFloor(enabled),
    staticInfo: () => live().staticInfo(),
    componentInfo: (id) => live().componentInfo(id),
    componentMasses: () => live().componentMasses(),
    stageFigures: () => live().stageFigures(),
    aeroSweep: (options) => live().aeroSweep(options),
    worstThetaDeg: (mach, aoaDeg) => live().worstThetaDeg(mach, aoaDeg),
    // OpenRocket's FlightResult; where and why each branch stopped is astra's own, and stays out of it.
    simulate: (options) => {
      const { end: _end, branchEnds: _branchEnds, ...result } = live().flight(options);
      return result;
    },
  };
  builtDesigns.set(wrapped, live);
  return wrapped;
}

export const astraBackend: EngineBackend = {
  load: async () => {
    await loadAstraKernel();
    return 'astra';
  },
  resetLoad: () => {
    kernel = null;
    loaded = null;
  },
  retryCanRecover: () => true,
  ready: () => loaded !== null,
  onLost: (listener) => {
    lostListeners.add(listener);
    return () => {
      lostListeners.delete(listener);
    };
  },
  setLengthUnit: (symbol) => {
    if (isLengthUnit(symbol)) lengthUnit = symbol;
  },
  lengthUnit: () => lengthUnit,
  setRogersKbfDefault: (enabled) => {
    rogersKbfDefault = enabled;
  },
  setSupersonicAeroDefault: (enabled) => {
    supersonicAeroDefault = enabled;
  },
  setStubbyNoseFloorDefault: (enabled) => {
    stubbyNoseFloorDefault = enabled;
  },
  build: (tree) => {
    // The kernel is read at each call, so a design built before a trap flies on the kernel loaded after it.
    const design = buildAstraDesign(withoutNoneSections(tree), {
      get kernel() {
        return loaded;
      },
      lengthUnit: () => lengthUnit,
    });
    if (rogersKbfDefault) design.setRogersKbf(true);
    if (supersonicAeroDefault) design.setSupersonicAero(true);
    if (stubbyNoseFloorDefault) design.setStubbyNoseFloor(true);
    return astraDesign(design);
  },
  reset: () => {
    generation++;
  },
  runBatch,
  // api/Expressions read as OpenRocket reads it; no kernel needed. The faults are the contract's.
  checkExpressions: (list) => checkExpressions(list),
  standardPressurePa: (altitudeM) => {
    if (loaded === null) return null;
    // OpenRocketEngine.finiteArg: a non-finite or absurd altitude is refused, not answered.
    if (!Number.isFinite(altitudeM) || Math.abs(altitudeM) > 1e6) {
      throw new Error(`getStandardPressure altitude must be a finite number within +/-1000000.0 (got ${altitudeM})`);
    }
    return loaded.standardPressure(altitudeM);
  },
  // api/OpenRocketEngine's free motor reads, worked out in TypeScript (motorCurve.ts calls no kernel); still null
  // until the backend is ready, as the contract has every backend answer. A curve OpenRocket cannot read fails
  // similarity with its message, and gives statistics no answer, as the OpenRocket adapter does.
  motorSimilarity: (a, b) => (loaded === null ? null : motorSimilarity(a, b)),
  motorStatistics: (curve) => {
    if (loaded === null) return null;
    try {
      return motorStatistics(curve);
    } catch {
      return null;
    }
  },
};
