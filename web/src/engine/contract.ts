// What the app may ask of an engine backend (docs/ENGINE_PROPOSAL.md). Only `engine/` implements it; the rest of the
// app reaches the physics through `engine/backend.ts`, never through a backend module.
import type { CustomExpression, ExpressionFault } from '../services/flight/customExpressions';
import type {
  AeroSweep,
  AeroSweepOptions,
  BatchRequest,
  BatchSummary,
  ComponentInfo,
  ComponentMass,
  FlightResult,
  IgnitionEvent,
  MotorSpec,
  MotorStatistics,
  RocketTree,
  SimulationOptions,
  StaticInfo,
} from './types';

/** One built design. Setters change what later reads report; a backend `reset` voids it. */
export interface EngineDesign {
  setMotorById(componentId: string, motor: MotorSpec): void;
  /** Call after setMotorById. */
  setMotorIgnitionById(componentId: string, event: IgnitionEvent, delayS?: number): void;
  setStageActiveById(componentId: string, active: boolean): void;
  setRogersKbf(enabled: boolean): void;
  /** mmrocket-sim's RASAero-style supersonic aerodynamics: CP, CNa and drag past Mach 1 corrected toward wind-tunnel data. */
  setSupersonicAero(enabled: boolean): void;
  /** mmrocket-sim's floor under a short, blunt nose's pressure drag. */
  setStubbyNoseFloor(enabled: boolean): void;
  staticInfo(): StaticInfo;
  componentInfo(componentId: string): ComponentInfo;
  componentMasses(): ComponentMass[];
  /** The first three stages, in order: each one's structure mass alone, and the structure CG of the stack from the sustainer through it. */
  stageFigures(): { mass: number; stackCg: number }[];
  aeroSweep(options?: AeroSweepOptions): AeroSweep;
  worstThetaDeg(mach?: number, aoaDeg?: number): number;
  simulate(options?: SimulationOptions): FlightResult;
}

/** The backends: OpenRocket's two builds and astra, each selectable in Settings. */
export type BackendId = 'or-wasm' | 'or-js' | 'astra';

/**
 * `auto` lets the backend choose (OpenRocket: WASM, falling back to JS). `astra` is astra alone, never falling back.
 * `compare` is development only: it runs astra beside OpenRocket and reports where they differ, answering with
 * OpenRocket.
 */
export type BackendPref = 'auto' | 'or-wasm' | 'or-js' | 'astra' | 'compare';

export type EngineLoadStatus = { phase: 'downloading'; loaded: number; total: number | null } | { phase: 'starting' };

export interface EngineBackend {
  /** Resolves to the backend that actually loaded, which `auto` may have chosen by falling back. */
  load(onStatus?: (s: EngineLoadStatus) => void, pref?: BackendPref): Promise<BackendId>;
  /** Abandons a failed or stalled load so the next `load` starts over. */
  resetLoad(): void;
  /** False when only a page reload can recover a failed load. */
  retryCanRecover(): boolean;
  /** False until the backend has loaded; the calls below need it. */
  ready(): boolean;
  /**
   * Calls `listener` each time the loaded backend is lost and a fresh load has started in its place (astra drops a
   * kernel that trapped); `load` then answers with that load. Returns the unsubscribe.
   */
  onLost(listener: () => void): () => void;
  /** Not formatting only: OpenRocket compares airframe step and gap warnings as text in this unit, as desktop does. */
  setLengthUnit(symbol: string): void;
  lengthUnit(): string;
  /** The aerodynamics every design built from now on reports, and flights given no `rogersKbf`. */
  setRogersKbfDefault(enabled: boolean): void;
  /** Likewise for supersonic aero, and flights given no `supersonicAero`. */
  setSupersonicAeroDefault(enabled: boolean): void;
  /** Likewise for the stubby-nose floor, and flights given no `stubbyNoseFloor`. */
  setStubbyNoseFloorDefault(enabled: boolean): void;
  build(tree: RocketTree): EngineDesign;
  /** Voids every design built so far. */
  reset(): void;
  /** Many flights of one built design; summary figures only, no series. */
  runBatch(design: EngineDesign, request: BatchRequest): BatchSummary[];
  checkExpressions(list: readonly CustomExpression[]): ExpressionFault[];
  /** Null before the backend is ready. */
  standardPressurePa(altitudeM: number): number | null;
  /** 0 to 1. Curves are `[time s, thrust N]`. Null before the backend is ready. */
  motorSimilarity(a: [number, number][], b: [number, number][]): number | null;
  /** Curve is `[time s, thrust N]`. Null before the backend is ready or for a curve it cannot read. */
  motorStatistics(curve: readonly (readonly [number, number])[]): MotorStatistics | null;
}
