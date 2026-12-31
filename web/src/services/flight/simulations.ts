import type {
  FlightResult,
  FlightRule,
  RocketTree,
  FlightSummary,
  SimStepper,
  SimulationOptions,
} from '../../engine/types';
import type { FlightConfig } from './flightConfigs';
import type { LaunchConditions } from '../design/orkTree';
import type { CompleteLaunch } from './requiredLaunch';
import { uuid } from '../app/uuid';
import { degToRad } from '../../prefs/units';
import { LAUNCH_SI } from '../../prefs/launchUnits';
import { stableJson } from '../app/stableJson';
import { DEFAULT_HEADING_DEG, rodHeadingDeg } from './windLevels';
import { collectNodes } from '../../tree/treeWalk';
import { isRecoveryDevice } from '../../tree/componentKinds';
import { MAIN_DEVICE_KEY } from '../../tree/findParts';
import { PIN_COUNT_KEY, PIN_FORCE_KEY, PIN_RING_KEY, PIN_SIZE_KEY } from './ejectionBay';
import { withoutIgnored } from '../design/engineTree';
import { BAYS_KEY } from './recoveryBays';
import {
  ALTIMETER_BACKUP_KEY,
  CHARGE_ALTIMETER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ORDER_KEY,
  UNIT_ROLE_KEY,
  CHARGE_ROLE_KEY,
  MOTOR_BACKUP_KEY,
} from './recoveryCharges';
import { OPENS_AT_KEY } from './opensAt';
import { aeroTablesOf, hasAeroTables, type AeroTables } from './aeroTables';
import { customExpressionsOf } from './customExpressions';
import { flightExtensionsOf } from './flightExtensions';
import { aeroModelOptions, flownAeroModel, type AeroModel } from './aeroModel';

// Radians, as `SimulationOptions.setMaximumStepAngle` clamps; the bridge's `SimulationConditions` has no clamp.
export const MAX_ANGLE_STEP_RANGE = { min: degToRad(1), max: degToRad(20) } as const;

export const clampMaxAngleStep = (rad: number): number =>
  Math.min(MAX_ANGLE_STEP_RANGE.max, Math.max(MAX_ANGLE_STEP_RANGE.min, rad));

export const SIM_STEPPERS: readonly SimStepper[] = ['rk4', 'rk6'];

export const stepperOf = <F extends SimStepper | null>(v: unknown, fallback: F): SimStepper | F =>
  typeof v === 'string' && (SIM_STEPPERS as readonly string[]).includes(v.toLowerCase())
    ? (v.toLowerCase() as SimStepper)
    : fallback;

export interface Simulation {
  id: string;
  name: string;
  configId: string;
  launch: LaunchConditions;
  result: FlightResult | null;
  // `key` is null when the file called the summary outdated.
  fileSummary?: { summary: FlightSummary; key: string | null };
  xmlExtra?: string[];
  // Outdated is derived from this, never stored.
  resultKey?: string;
  resultLaunch?: LaunchConditions;
  prefs?: Partial<SimPrefs>;
  // Astra only, and the app's own: no .ork holds them.
  rules?: FlightRule[];
}

// Compared by reference: store actions replace rather than mutate.
export interface SimInputs {
  config: FlightConfig;
  launch: LaunchConditions;
  prefs: Partial<SimPrefs> | undefined;
  // The custom aerodynamic data and desktop's extensions live here.
  xmlExtra: string[] | undefined;
  rules: FlightRule[] | undefined;
}

export function simInputs(sim: Simulation, config: FlightConfig): SimInputs {
  return { config, launch: sim.launch, prefs: sim.prefs, xmlExtra: sim.xmlExtra, rules: sim.rules };
}

export function sameSimInputs(a: SimInputs, b: SimInputs): boolean {
  return (
    a.config === b.config &&
    a.launch === b.launch &&
    a.prefs === b.prefs &&
    a.xmlExtra === b.xmlExtra &&
    a.rules === b.rules
  );
}

/** What only astra flies of a simulation: desktop's AirStart, StopSimulation and RollControl extensions, and its event rules. */
export function astraFlightOf(sim: Pick<Simulation, 'xmlExtra' | 'rules'>): AstraFlight {
  const { airStart, stopSimulation, rollControl } = flightExtensionsOf(sim.xmlExtra);
  return {
    ...(airStart ? { airStart } : {}),
    ...(stopSimulation ? { stopSimulation } : {}),
    ...(rollControl ? { rollControl } : {}),
    ...(sim.rules?.length ? { rules: sim.rules } : {}),
  };
}

export type AstraFlight = Pick<SimulationOptions, 'airStart' | 'stopSimulation' | 'rules' | 'rollControl'>;

const hasAstraFlight = (a: AstraFlight): boolean => !!(a.airStart || a.stopSimulation || a.rules || a.rollControl);

export function effectivePrefs(globals: SimPrefs, own: Partial<SimPrefs> | undefined): SimPrefs {
  return { ...globals, ...own };
}

// Bay records and opening joints fly nothing, and the kernel knows only the drogue, not which device is main.
const NOT_FLOWN = new Set([
  'name',
  BAYS_KEY,
  MAIN_DEVICE_KEY,
  OPENS_AT_KEY,
  // What a charge is wired to is a record: the kernel flies the charge's mass alone.
  CHARGE_ORDER_KEY,
  CHARGE_DEVICE_KEY,
  CHARGE_ALTIMETER_KEY,
  ALTIMETER_BACKUP_KEY,
  UNIT_ROLE_KEY,
  CHARGE_ROLE_KEY,
  MOTOR_BACKUP_KEY,
  // A pin object flies as its mass: how many pins and what size is a record for the bays.
  PIN_COUNT_KEY,
  PIN_SIZE_KEY,
  PIN_FORCE_KEY,
  PIN_RING_KEY,
]);
const treeKeys = new WeakMap<RocketTree, string>();

// Recovery device names stay in because a run's deployments name their device.
export function flightKey(tree: RocketTree): string {
  let key = treeKeys.get(tree);
  if (key === undefined) {
    // Ignored parts are not flown, so ignoring one changes the key and nothing else about it does.
    const flown = withoutIgnored(tree.components);
    const deviceNames = collectNodes(flown, (n) => isRecoveryDevice(n.type)).map((n) => n.name);
    key = stableJson([flown, deviceNames], NOT_FLOWN);
    treeKeys.set(tree, key);
  }
  return key;
}

const resultKeys = new WeakMap<
  Simulation,
  { tree: RocketTree; config: FlightConfig; globals: SimPrefs; key: string }
>();

export function resultKey(tree: RocketTree, config: FlightConfig, sim: Simulation, globals: SimPrefs): string {
  // Inputs are replaced, never mutated, so identity is a valid hit test.
  const hit = resultKeys.get(sim);
  if (hit && hit.tree === tree && hit.config === config && hit.globals === globals) return hit.key;
  const key = computeResultKey(tree, config, sim, globals);
  resultKeys.set(sim, { tree, config, globals, key });
  return key;
}

function computeResultKey(tree: RocketTree, config: FlightConfig, sim: Simulation, globals: SimPrefs): string {
  const { id: _id, name: _name, ...flown } = config;
  const prefs = effectivePrefs(globals, sim.prefs);
  // None is flown, the launcher aside: guide-aware clearance follows it on a design with both lugs and buttons.
  const { weatherSource: _source, keptWindLevels: _kept, launcher: _launcher, ...launch } = sim.launch;
  // OpenRocket's model and OpenRocket's engine add nothing, so a run saved before either choice existed keeps its key.
  // The drogue threshold never reaches an engine.
  const keyed = SIM_PREF_KEYS.filter(
    (k) =>
      k !== 'drogueLowSpeedWarn' &&
      (k !== 'aeroModel' || flownAeroModel(prefs.aeroModel, prefs.engine === 'astra') === 'mmrocket') &&
      (k !== 'engine' || prefs.engine !== undefined),
  );
  // Only a tabled simulation adds them, so every other key stays as it was.
  const tables = aeroTablesOf(sim.xmlExtra);
  const flownTables = hasAeroTables(tables) ? [tables] : [];
  // Likewise. Named in it: a result carries its expressions' names and units.
  const expressions = customExpressionsOf(tree);
  const flownExpressions = expressions.length ? [{ expressions }] : [];
  // Only astra flies them, and only a simulation with one adds them.
  const astra = prefs.engine === 'astra' ? astraFlightOf(sim) : {};
  const flownAstra = hasAstraFlight(astra) ? [{ astra }] : [];
  // Likewise: any other design flies alike from a rail and a rod.
  const flownLauncher =
    prefs.guideAwareRodClearance && hasLugsAndButtons(tree) ? [{ launcher: flownLauncherOf(sim.launch) }] : [];
  return stableJson([
    flightKey(tree),
    flown,
    launch,
    keyed.map((k) => prefs[k] ?? null),
    ...flownTables,
    ...flownExpressions,
    ...flownAstra,
    ...flownLauncher,
  ]);
}

/** The launcher the engines fly: the simulation's choice, else a rod, as the launch panel shows a design with both. */
const flownLauncherOf = (launch: Pick<LaunchConditions, 'launcher'>): 'rail' | 'rod' =>
  launch.launcher === 'rail' ? 'rail' : 'rod';

const hasLugsAndButtons = (tree: RocketTree): boolean => {
  const types = new Set(
    collectNodes(tree.components, (n) => n.type === 'launchlug' || n.type === 'railbutton').map((n) => n.type),
  );
  return types.size === 2;
};

export function isOutdated(sim: Simulation, tree: RocketTree, config: FlightConfig, globals: SimPrefs): boolean {
  if (sim.result !== null) return sim.resultKey !== resultKey(tree, config, sim, globals);
  if (sim.fileSummary) return sim.fileSummary.key !== resultKey(tree, config, sim, globals);
  return false;
}

export interface ResultFlight {
  id: string;
  name: string;
  result: FlightResult;
  launch: LaunchConditions;
}

// `chosen` null means the active simulation.
export function resultFlight(
  sims: readonly Simulation[],
  chosen: string | null,
  activeId: string,
): ResultFlight | null {
  const byId = (id: string | null) => (id == null ? undefined : sims.find((x) => x.id === id));
  // Resolves as `selectActive` does, so the charts and `selectShownSim` tiles agree.
  return toResultFlight(byId(chosen)) ?? toResultFlight(byId(activeId) ?? sims[0]);
}

export function toResultFlight(sim: Simulation | undefined): ResultFlight | null {
  return sim?.result
    ? { id: sim.id, name: sim.name, result: sim.result, launch: sim.resultLaunch ?? sim.launch }
    : null;
}

export type SimStatus = 'notRun' | 'queued' | 'running' | 'failed' | 'outdated' | 'upToDate' | 'fromFile';

export type SimRun = { phase: 'queued' } | { phase: 'running' } | { phase: 'failed'; tree: RocketTree };

// A `failed` entry only counts against the design it was recorded on.
export function simStatus(
  sim: Simulation,
  runs: Record<string, SimRun>,
  tree: RocketTree,
  outdated: boolean,
): SimStatus {
  const run = runs[sim.id];
  if (run?.phase === 'queued') return 'queued';
  if (run?.phase === 'running') return 'running';
  if (run?.phase === 'failed' && run.tree === tree) return 'failed';
  if (!sim.result) return sim.fileSummary ? (outdated ? 'outdated' : 'fromFile') : 'notRun';
  return outdated ? 'outdated' : 'upToDate';
}

const SIM_STATUS_KEY: Record<SimStatus, string> = {
  upToDate: 'sims.statusUpToDate',
  outdated: 'sims.statusOutdated',
  queued: 'sims.statusQueued',
  running: 'sims.statusRunning',
  failed: 'sims.statusFailed',
  notRun: 'sims.notRun',
  fromFile: 'sims.statusFromFile',
};

export function simStatusLabel(status: SimStatus, t: (key: string) => string): string {
  return t(SIM_STATUS_KEY[status]);
}

export const withoutResults = (sims: readonly Simulation[]): Simulation[] =>
  sims.map((s) => ({ ...s, result: null, resultLaunch: undefined }));

// A UUID, so ids minted after a reload cannot collide with persisted ones.
function newSimId(): string {
  return uuid();
}

/** `base`, or `base 2`, `base 3` ... where it is taken. */
export function nextFreeName(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base} ${n}`;
  return name;
}

export function newSimulation(name: string, configId: string, launch: LaunchConditions): Simulation {
  return { id: newSimId(), name, configId, launch, result: null };
}

/** A new simulation, not yet run, with the source's launch, settings and custom aerodynamic data, as a desktop copy has. */
export function copySim(src: Simulation, name: string, configId: string): Simulation {
  return {
    ...newSimulation(name, configId, src.launch),
    prefs: src.prefs,
    ...(src.xmlExtra ? { xmlExtra: src.xmlExtra } : {}),
    ...(src.rules ? { rules: src.rules } : {}),
  };
}

export interface SimPrefs {
  timeStep: number;
  maxTime: number;
  // Radians.
  maxAngleStep: number;
  stepper: SimStepper;
  randomSeed: number | null;
  // m/s.
  deploymentSpeedWarn: number;
  mainHighSpeedWarn: number;
  mainLowSpeedWarn: number;
  // Desktop's, kept for the round trip: no engine reads it.
  drogueLowSpeedWarn: number;
  guideAwareRodClearance: boolean;
  // m/s.
  railExitVelocityMin: number;
  aeroModel: AeroModel;
  // The kernel compares lengths as text in this unit, so a unit switch changes what a run records.
  lengthUnit?: string;
  // Set only on astra: a run flown on OpenRocket (either build) keeps its key, and one flown on the other engine is outdated.
  engine?: 'astra';
}

// A key missing here would never invalidate results; `EXHAUSTIVE` fails to compile then.
export const SIM_PREF_KEYS = [
  'timeStep',
  'maxTime',
  'maxAngleStep',
  'stepper',
  'randomSeed',
  'deploymentSpeedWarn',
  'mainHighSpeedWarn',
  'mainLowSpeedWarn',
  'drogueLowSpeedWarn',
  'guideAwareRodClearance',
  'railExitVelocityMin',
  'aeroModel',
  'lengthUnit',
  'engine',
] as const satisfies readonly (keyof SimPrefs)[];

type EXHAUSTIVE =
  Exclude<keyof SimPrefs, (typeof SIM_PREF_KEYS)[number]> extends never
    ? true
    : ['SIM_PREF_KEYS is missing', Exclude<keyof SimPrefs, (typeof SIM_PREF_KEYS)[number]>];
const _exhaustive: EXHAUSTIVE = true;
void _exhaustive;

// Key by key: the settings object is rebuilt on every unrelated change.
export function changedPrefKeys(before: SimPrefs, after: SimPrefs): (keyof SimPrefs)[] {
  return SIM_PREF_KEYS.filter((k) => before[k] !== after[k]);
}

// The bridge defaults an omitted seed to 42; mirrors OpenRocket's `new Random().nextInt()`, signed 32-bit.
export const freshSeed = (): number => Math.floor(Math.random() * 2 ** 32) - 2 ** 31;

// Matches the bridge's `(int)` cast (truncate, saturate) so the field shows the seed flown.
export function seedFromInput(v: number | null): number | null {
  if (v == null || Number.isNaN(v)) return null;
  return Math.max(-(2 ** 31), Math.min(2 ** 31 - 1, Math.trunc(v)));
}

// Radians, kelvin, Pa. `tables` are the simulation's desktop CSV tables (`aeroTablesOf`); `astra` what only astra
// flies (`astraFlightOf`), passed on only when the run is on astra.
export function simConditions(
  launch: CompleteLaunch,
  prefs?: SimPrefs,
  tables: AeroTables = {},
  astra: AstraFlight = {},
) {
  return {
    ...(prefs?.engine === 'astra' ? astra : {}),
    launchRodLength: launch.launchRodLengthM,
    launchRodAngle: degToRad(launch.launchRodAngleDeg),
    launchRodDirection: degToRad(rodHeadingDeg(launch)),
    windAverage: launch.windAverage,
    windStdDeviation: launch.windStdDev,
    windDirection: degToRad(launch.windDirectionDeg ?? DEFAULT_HEADING_DEG),
    windLevels: launch.windLevels?.map((l) => ({
      altitude: l.altitudeM,
      speed: l.speed,
      direction: degToRad(l.directionDeg),
      stddev: l.stddev,
    })),
    windAltitudeReference: launch.windAltitudeReference,
    geodetic: launch.geodetic,
    gravityModel: launch.gravityModel,
    constantGravity: launch.constantGravity,
    // A stored value can hold a step outside the range the kernel flies.
    maxAngleStep: prefs?.maxAngleStep == null ? undefined : clampMaxAngleStep(prefs.maxAngleStep),
    stepper: prefs?.stepper,
    launchAltitude: launch.launchAltitudeM,
    launchLatitude: launch.latitudeDeg,
    launchLongitude: launch.longitudeDeg,
    temperature: launch.temperatureC != null ? LAUNCH_SI.degC.toSi(launch.temperatureC) : undefined,
    pressure: launch.pressureHPa != null ? LAUNCH_SI.hPa.toSi(launch.pressureHPa) : undefined,
    // Omitted when null: the bridge reads an absent key as NaN and stays ISA.
    relativeHumidity: launch.relativeHumidity ?? undefined,
    atmosphereLevels: launch.atmosphereLevels?.length
      ? launch.atmosphereLevels.map((l) => ({
          altitude: l.altitudeM,
          temperature: LAUNCH_SI.degC.toSi(l.temperatureC),
          pressure: LAUNCH_SI.hPa.toSi(l.pressureHPa),
          relativeHumidity: l.relativeHumidity,
        }))
      : undefined,
    timeStep: prefs?.timeStep,
    maxTime: prefs?.maxTime,
    randomSeed: prefs?.randomSeed ?? freshSeed(),
    recoverySpeedWarn: prefs?.deploymentSpeedWarn,
    mainHighSpeedWarn: prefs?.mainHighSpeedWarn,
    mainLowSpeedWarn: prefs?.mainLowSpeedWarn,
    guideAwareRodClearance: prefs?.guideAwareRodClearance,
    // Only guide-aware clearance reads it.
    ...(prefs?.guideAwareRodClearance ? { launcher: flownLauncherOf(launch) } : {}),
    railExitMinSpeed: prefs?.railExitVelocityMin,
    // Only astra flies the MMRocket model.
    ...aeroModelOptions(prefs && flownAeroModel(prefs.aeroModel, prefs.engine === 'astra')),
    dragLookup: tables.dragLookup,
    stabilityLookup: tables.stabilityLookup,
    // All series, not `summary`'s 17: the app can only plot or export what it asked for.
    series: 'full' as const,
  };
}
