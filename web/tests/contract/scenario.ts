// Contract scenarios: one design flown through any engine backend, read the way the app reads it. A scenario file is
// plain data (docs/ENGINE_PROPOSAL.md, "Scenarios become data"), so every backend runs the same inputs.
import type { EngineBackend } from '../../src/engine/contract';
import type { DesignSetup } from '../../src/services/design/buildRocket';
import type {
  AeroSweep,
  AeroSweepOptions,
  BatchRequest,
  BatchSummary,
  ComponentInfo,
  ComponentMass,
  ComponentNode,
  FlightEvent,
  FlightSummary,
  RocketTree,
  SimulationOptions,
  StaticInfo,
} from '../../src/engine/types';

export interface Scenario {
  id: string;
  /** Where it came from, for a person reading a failure. */
  source: string;
  /** The tree the engine builds (ignored parts left out), as the app sends it. */
  tree: RocketTree;
  setup: DesignSetup;
  sweep: AeroSweepOptions;
  flight: SimulationOptions;
  batch: BatchRequest;
}

type Section<T> = T | { error: string };

export interface ScenarioResult {
  static: Section<StaticInfo>;
  masses: Section<ComponentMass[]>;
  /** componentInfo for every part with an id, in tree order. */
  parts: Section<Record<string, ComponentInfo>>;
  /** stageFigures: each stage's mass alone and its stack's CG. */
  stages: Section<{ mass: number; stackCg: number }[]>;
  sweep: Section<AeroSweep>;
  worstThetaDeg: Section<number>;
  flight: Section<{
    summary: FlightSummary;
    events: FlightEvent[];
    branches: { name: string; events: FlightEvent[] }[];
    /** Each of SAMPLED_CHANNELS at evenly spaced times; `samples.time` is those times. */
    samples: Record<string, (number | null)[]>;
  }>;
  batch: Section<BatchSummary[]>;
}

/** The channels every backend must report, sampled rather than kept whole so a golden file stays readable. */
const SAMPLED_CHANNELS = [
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

const SAMPLES = 25;

function section<T>(read: () => T): Section<T> {
  try {
    return read();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

const finite = (v: number | null | undefined): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/**
 * Each channel at evenly spaced times from launch to the last point, linearly interpolated. By time, not by index:
 * backends take different steps (astra entirely different ones), so index k is a different moment on each.
 */
function sampleByTime(time: number[], values: (number | null)[] | undefined): (number | null)[] {
  const end = time[time.length - 1] ?? 0;
  let j = 0;
  return Array.from({ length: SAMPLES }, (_, k) => {
    const t = (k * end) / (SAMPLES - 1);
    while (j < time.length - 2 && time[j + 1]! < t) j++;
    const a = finite(values?.[j]);
    const b = finite(values?.[j + 1]);
    if (a === null || b === null || time.length < 2) return a;
    const span = time[j + 1]! - time[j]!;
    const f = span > 0 ? Math.min(1, Math.max(0, (t - time[j]!) / span)) : 0;
    return a + (b - a) * f;
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The kernel keys each part with a fresh UUID per build, which says nothing about the physics. Each distinct one
 * becomes `part-N` in order of first appearance, so the joins between sections (masses to sweep rows) still hold.
 */
function stableKeys<T>(result: T): T {
  const names = new Map<string, string>();
  return JSON.parse(JSON.stringify(result), (_k, v: unknown) => {
    if (typeof v !== 'string' || !UUID.test(v)) return v;
    let name = names.get(v);
    if (!name) names.set(v, (name = `part-${names.size + 1}`));
    return name;
  }) as T;
}

export type SectionName = keyof ScenarioResult;

/** Builds once per section, as the app does: a reset voids the previous design. Only `only` is read when given. */
export function runScenario(
  backend: EngineBackend,
  s: Scenario,
  only?: readonly SectionName[],
): Partial<ScenarioResult> {
  return stableKeys(readScenario(backend, s, only));
}

function nodeIds(nodes: readonly ComponentNode[]): string[] {
  return nodes.flatMap((n) => [...(n.id === undefined ? [] : [n.id]), ...nodeIds(n.children ?? [])]);
}

function readScenario(backend: EngineBackend, s: Scenario, only?: readonly SectionName[]): Partial<ScenarioResult> {
  const built = () => {
    backend.reset();
    const d = backend.build(s.tree);
    for (const { mountId, motor, ignition } of s.setup.motors) {
      d.setMotorById(mountId, motor);
      if (ignition) d.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
    }
    for (const id of s.setup.groundedStages) d.setStageActiveById(id, false);
    return d;
  };
  const all: { [K in SectionName]: () => ScenarioResult[K] } = {
    static: () => section(() => built().staticInfo()),
    masses: () => section(() => built().componentMasses()),
    parts: () =>
      section(() => {
        const d = built();
        return Object.fromEntries(nodeIds(s.tree.components).map((id) => [id, d.componentInfo(id)]));
      }),
    stages: () => section(() => built().stageFigures()),
    sweep: () => section(() => built().aeroSweep(s.sweep)),
    worstThetaDeg: () => section(() => built().worstThetaDeg(0.3, 0)),
    flight: () =>
      section(() => {
        const r = built().simulate(s.flight);
        const samples: Record<string, (number | null)[]> = {};
        for (const ch of SAMPLED_CHANNELS) samples[ch] = sampleByTime(r.series.time, r.series[ch]);
        return {
          summary: r.summary,
          events: r.events,
          branches: (r.branches ?? []).map((b) => ({ name: b.name, events: b.events })),
          samples,
        };
      }),
    batch: () => section(() => backend.runBatch(built(), s.batch)),
  };
  const names = only ?? (Object.keys(all) as SectionName[]);
  return Object.fromEntries(names.map((name) => [name, all[name]()])) as Partial<ScenarioResult>;
}
