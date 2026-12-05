// astra's refusals and failures against OpenRocket's own: the flight option errors, the design refusals and the
// flight failures, in the facade's text, numbers printed as Java prints a double. The flights here are the differential
// fuzzer's finds (tests/engine/fuzz-cases).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign } from '../../../engine-astra/ts/design';
import { loadKernel, type AstraKernel } from '../../../engine-astra/ts/kernel';
import { engine } from '../../src/engine/backend';
import { EngineCallError, __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { MotorSpec, RocketTree, SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenario = JSON.parse(
  readFileSync(fileURLToPath(new URL('../contract/scenarios/a-simple-model-rocket.json', import.meta.url)), 'utf8'),
) as Scenario;

const kernelBytes = readFileSync(fileURLToPath(new URL('../../public/engine/astra-kernel.wasm', import.meta.url)));
let kernel: AstraKernel;

beforeAll(async () => {
  __setEngineForTests((await loadEngine()) as Parameters<typeof __setEngineForTests>[0]);
  kernel = await loadKernel(kernelBytes);
});

/** The exception's own message: OpenRocket's backend wraps the Java one in its call sentence. */
const messageOf = (fly: () => unknown): string => {
  try {
    fly();
  } catch (e) {
    const detail = e instanceof EngineCallError ? e.values?.detail : undefined;
    return typeof detail === 'string' ? detail : (e as Error).message;
  }
  throw new Error('flew without an error');
};

const level = { speed: 3, direction: 1, stddev: 0 };

describe('astra flight option errors', () => {
  it.each([10, 1e7, 0.5])('repeats the altitude %s as OpenRocket prints it', (altitude) => {
    const options: SimulationOptions = {
      ...scenario.flight,
      windLevels: [
        { altitude, ...level },
        { altitude, ...level },
      ],
    };
    const theirs = messageOf(() => engine().build(scenario.tree).simulate(options));
    const mine = messageOf(() => buildAstraDesign(scenario.tree, { kernel, lengthUnit: () => 'cm' }).flight(options));
    expect(theirs).toMatch(/^wind levels repeat the altitude /);
    expect(mine).toBe(theirs);
  });
});

/** A fuzz case's smallest design, its motors and its flight options. */
interface SavedCase {
  tree: RocketTree;
  setup: { motors: { mountId: string; motor: MotorSpec }[] };
  flight: SimulationOptions;
}

const saved = (name: string): SavedCase =>
  (
    JSON.parse(readFileSync(fileURLToPath(new URL(`./fuzz-cases/${name}.json`, import.meta.url)), 'utf8')) as {
      smallest: SavedCase;
    }
  ).smallest;

/** The case built on both engines with its motors set. */
function both(c: SavedCase) {
  const or = engine().build(c.tree);
  const astra = buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' });
  for (const { mountId, motor } of c.setup.motors) {
    or.setMotorById(mountId, motor);
    astra.setMotorById(mountId, motor);
  }
  return { or, astra };
}

describe('astra flight failures', () => {
  it('fails a structure whose inertia is NaN as calculateStructureMass does', () => {
    // A nose and a tube on automatic radii with nothing to size them from: the structure's inertias are NaN.
    const c = saved('flight-structure-mass-nan');
    const { or, astra } = both(c);
    const theirs = messageOf(() => or.simulate(c.flight));
    expect(theirs).toBe(
      'BUG: Simulation resulted in not-a-number (NaN) value for structureMass.getLongitudinalInertia(), please ' +
        'report a bug.',
    );
    expect(messageOf(() => astra.flight(c.flight))).toBe(theirs);
    const request = { samples: [c.flight], metrics: ['maxAltitude'] as const };
    // OpenRocket's backend wraps a sample's message in its call sentence.
    const [orSample] = engine().runBatch(or, request);
    const orError = orSample && 'error' in orSample ? orSample.error : '';
    expect(orError.endsWith(`: ${theirs}`), orError).toBe(true);
    expect(astra.batch(request)).toEqual([{ error: theirs }]);
  });

  it('fails motors whose inertia is NaN as calculateMotorMass does', () => {
    // A motor so wide that its unit inertias overflow to infinity, and that weighs nothing once burned out: there its
    // inertias are infinity times nothing, NaN.
    const [{ mountId, motor }] = scenario.setup.motors as [{ mountId: string; motor: MotorSpec }];
    const masses = motor.masses.map((m, i) => (i === motor.masses.length - 1 ? 0 : m));
    const c: SavedCase = {
      tree: scenario.tree,
      setup: { motors: [{ mountId, motor: { ...motor, diameter: 1e200, masses } }] },
      flight: scenario.flight,
    };
    const { or, astra } = both(c);
    const theirs = messageOf(() => or.simulate(c.flight));
    expect(theirs).toBe(
      'BUG: Simulation resulted in not-a-number (NaN) value for motorMass.getLongitudinalInertia(), please report a ' +
        'bug.',
    );
    expect(messageOf(() => astra.flight(c.flight))).toBe(theirs);
    const request = { samples: [c.flight], metrics: ['maxAltitude'] as const };
    const [orSample] = engine().runBatch(or, request);
    const orError = orSample && 'error' in orSample ? orSample.error : '';
    expect(orError.endsWith(`: ${theirs}`), orError).toBe(true);
    expect(astra.batch(request)).toEqual([{ error: theirs }]);
  });
});

describe('astra with a stability lookup table', () => {
  it('flies a design with no CP of its own as OpenRocket does', () => {
    // A bare tube has no CNa, so its own CP has no weight; LookupTableStabilityCalculator.getCP is the table's. The
    // case's table has no lift and no moment, so the rocket flies straight up.
    const c = saved('flight-stability-table-no-cp-abort');
    const { or, astra } = both(c);
    const theirs = or.simulate(c.flight);
    const mine = astra.flight(c.flight);
    expect(mine.events.map((e) => e.type)).toEqual(theirs.events.map((e) => e.type));
    expect(mine.events.some((e) => e.type === 'SIM_ABORT')).toBe(false);
    expect(theirs.summary.maxAltitude).toBeGreaterThan(100);
    expect(mine.summary.maxAltitude).toBeCloseTo(theirs.summary.maxAltitude, 6);
  });

  it.each(['flight-stability-table-separated-stage-tumbles', 'flight-stability-table-pods-separated-stage'])(
    'does not tumble a separated stage the table gives a CP: %s',
    (name) => {
      const c = saved(name);
      const { or, astra } = both(c);
      const types = (f: { branches?: { events: { type: string }[] }[] }) =>
        (f.branches ?? []).map((b) => b.events.map((e) => e.type));
      const theirs = types(or.simulate(c.flight));
      expect(theirs.length).toBeGreaterThan(1);
      expect(theirs.flat()).not.toContain('TUMBLE');
      expect(types(astra.flight(c.flight))).toEqual(theirs);
    },
  );
});

/** The message a build refuses with, or null when it builds. */
function refusal(build: () => unknown): string | null {
  try {
    build();
    return null;
  } catch (e) {
    const detail = e instanceof EngineCallError ? e.values?.detail : undefined;
    return typeof detail === 'string' ? detail : (e as Error).message;
  }
}

type Part = Record<string, unknown>;

/** A one-stage rocket: a nose, and a body tube holding `parts`. */
const inTube = (...parts: Part[]): RocketTree =>
  ({
    name: 'R',
    components: [
      {
        type: 'stage',
        id: 's',
        children: [
          { type: 'nosecone', id: 'n' },
          { type: 'bodytube', id: 't', children: parts },
        ],
      },
    ],
  }) as unknown as RocketTree;

/** A one-stage rocket whose stage holds `parts`. */
const inStage = (...parts: Part[]): RocketTree =>
  ({ name: 'R', components: [{ type: 'stage', id: 's', children: parts }] }) as unknown as RocketTree;

const freeform = (points: unknown): Part => ({ type: 'freeformfinset', id: 'f', points });

/** Every family of ComponentFactory's, JsonLite's and buildRocket's refusals, and parts both build. */
const BAD_DESIGNS: [string, RocketTree][] = [
  // JsonLite.wrongType: each Java class a JSON value parses into.
  ['a string read as a boolean', inStage({ type: 'transition', filled: 'yes' })],
  ['a boolean read as a number', inStage({ type: 'nosecone', length: true })],
  ['a list read as a number', inStage({ type: 'bodytube', length: [1] })],
  ['an object read as a number', inStage({ type: 'bodytube', length: { v: 1 } })],
  ['a number read as a string', inStage({ type: 5 })],
  ['a number read as a name', inStage({ type: 'nosecone', name: 3 })],
  ['children that are not a list', inStage({ type: 'bodytube', children: { a: 1 } })],
  ['a child that is a number', inStage({ type: 'bodytube', children: [3] })],
  ['a child that is null', inStage({ type: 'bodytube', children: [null] })],
  ['a child that is a string', inStage({ type: 'bodytube', children: ['x'] })],
  ['a child that is a list', inStage({ type: 'bodytube', children: [[]] })],
  ['components that are not a list', { name: 'R', components: 'x' } as unknown as RocketTree],
  ['a non-finite number, which JSON writes as null', inStage({ type: 'bodytube', length: Number.NaN })],
  // ComponentFactory.dbl and count, numbers printed as Java prints a double.
  ['a length out of range', inStage({ type: 'bodytube', length: 1e7 })],
  ['a whole length out of range', inStage({ type: 'bodytube', length: 2000000 })],
  ['a negative thickness', inStage({ type: 'bodytube', thickness: -0.5 })],
  ['a negative whole mass', inTube({ type: 'masscomponent', mass: -1 })],
  ['a fin count past the limit', inTube({ type: 'trapezoidfinset', finCount: 9 })],
  ['a fractional fin count', inTube({ type: 'ellipticalfinset', finCount: 2.5 })],
  ['an instance count of zero', inTube({ type: 'centeringring', instanceCount: 0 })],
  ['a line count past the limit', inTube({ type: 'parachute', lineCount: 1025 })],
  ['a tube fin count past the limit', inTube({ type: 'tubefinset', finCount: 7.5 })],
  ['a pod count past the limit', inTube({ type: 'podset', instanceCount: 65 })],
  // Unknown names, with the names each one lists.
  ['an unknown component type', inStage({ type: 'wing' })],
  ['an unknown nose shape', inStage({ type: 'nosecone', shape: 'blunt' })],
  ['an unknown transition shape', inStage({ type: 'transition', shape: 'blunt' })],
  ['an unknown position method', inTube({ type: 'launchlug', position: { method: 'side' } })],
  ['an unknown cross-section', inTube({ type: 'trapezoidfinset', crossSection: 'wedge' })],
  ['an unknown deploy event', inTube({ type: 'parachute', deployEvent: 'landing' })],
  ['an unknown finish on an external part', inStage({ type: 'bodytube', finish: 'glossy' })],
  ['an unknown mass component type', inTube({ type: 'masscomponent', massComponentType: 'radio' })],
  ['an unknown radius method', inTube({ type: 'podset', radiusMethod: 'outer' })],
  ['an unknown angle method', inTube({ type: 'parallelstage', angleMethod: 'mirror' })],
  ['an unknown ignition event', inTube({ type: 'innertube', ignitionEvent: 'apogee' })],
  ['an unknown separation event', { name: 'R', components: [{ type: 'stage', separationEvent: 'x' }] } as never],
  ['an unknown airfoil section', inTube({ type: 'trapezoidfinset', airfoilSection: 'flat' })],
  ['an unknown cluster', inTube({ type: 'innertube', cluster: '7-ring' })],
  [
    'an unknown tab position method',
    inTube({ type: 'trapezoidfinset', tabHeight: 0.01, tabLength: 0.02, tabOffsetMethod: 'x' }),
  ],
  // Freeform fin points.
  [
    'fin points that are not numbers',
    inTube(
      freeform([
        [0, 0],
        ['a', 0],
        [0.1, 0],
      ]),
    ),
  ],
  [
    'a fin point JSON writes as null',
    inTube(
      freeform([
        [0, 0],
        [Number.POSITIVE_INFINITY, 0],
        [0.1, 0],
      ]),
    ),
  ],
  [
    'too few fin points',
    inTube(
      freeform([
        [0, 0],
        [0.1, 0],
      ]),
    ),
  ],
  [
    'a fin point out of range',
    inTube(
      freeform([
        [0, 0],
        [2e6, 0.1],
        [0.1, 0],
      ]),
    ),
  ],
  [
    'a fin outline that crosses itself',
    inTube(
      freeform([
        [0, 0],
        [0.1, 0.05],
        [0.1, 0],
        [0, 0.05],
      ]),
    ),
  ],
  // buildRocket's and checkSize's.
  [
    'a top level mixing stages and parts',
    { name: 'R', components: [{ type: 'stage' }, { type: 'nosecone' }] } as never,
  ],
  ['more than 1000 parts', inStage(...Array.from({ length: 1001 }, () => ({ type: 'bodytube' })))],
  [
    'more than 20000 instances',
    inTube({
      type: 'podset',
      instanceCount: 64,
      children: [
        {
          type: 'podset',
          instanceCount: 64,
          children: [{ type: 'bodytube', children: [{ type: 'centeringring', instanceCount: 64 }] }],
        },
      ],
    }),
  ],
  [
    'more than 16 automatic radii in a row',
    inStage(...Array.from({ length: 17 }, () => ({ type: 'bodytube', outerRadiusAuto: true }))),
  ],
  // Which refusal comes first: checkSize reads every part's counts before any part is built.
  [
    'an unknown shape before a bad fin count',
    inTube({ type: 'transition', shape: 'blunt' }, { type: 'trapezoidfinset', finCount: 9 }),
  ],
  [
    'a bad flag before a bad child',
    inStage({ type: 'nosecone', aftRadiusAuto: 1 }, { type: 'bodytube', children: [3] }),
  ],
  // Built by both: a finish only an external part reads, and stage figures JsonLite reads unchecked.
  ['an unknown finish on an inner part', inTube({ type: 'centeringring', finish: 'glossy' })],
  [
    'a stage separation delay past the part range',
    {
      name: 'R',
      components: [{ type: 'stage', separationEvent: 'burnout', separationDelay: 2e6, nozzleExitDiameter: 3e6 }],
    } as never,
  ],
  ['a position that is not an object', inTube({ type: 'launchlug', position: 'top' })],
];

describe('astra design refusals', () => {
  it.each(BAD_DESIGNS)('refuses %s as OpenRocket does', (_label, tree) => {
    const theirs = refusal(() => engine().build(tree));
    expect(refusal(() => buildAstraDesign(tree, { kernel: null, lengthUnit: () => 'cm' }))).toBe(theirs);
  });

  it('holds every refusal family', () => {
    const texts = BAD_DESIGNS.map(([, tree]) => refusal(() => engine().build(tree)) ?? 'built');
    for (const family of [
      /^JSON: key '\w+' should be a \w+, got (String|Double|Boolean|ArrayList|LinkedHashMap)$/,
      /^JSON: every entry of 'children' should be an object, got (Double|null|String|ArrayList)$/,
      /^'components' must be a list, got String$/,
      /^'length' is out of range \(got 1\.0E7; the limit is 1000000\.0\)$/,
      /^'\w+' must not be negative \(got -1\.0\)$/,
      /^'finCount' must be a whole number in 1\.\.8 \(got 9\.0\)$/,
      /^Unknown \w[\w -]*: '[\w-]+' \(expected one of [\w, ]+\)$/,
      /^Unknown (ignition|separation) event: \w+$/,
      /^Unknown cluster configuration: /,
      /^Unknown airfoilSection /,
      /^Unknown component type: /,
      /^freeformfinset /,
      /^Fin set "/,
      /^Top level mixes stage and component nodes/,
      /^The design has more than \d+ /,
      /^built$/,
    ]) {
      expect(
        texts.some((t) => family.test(t)),
        String(family),
      ).toBe(true);
    }
  });
});
