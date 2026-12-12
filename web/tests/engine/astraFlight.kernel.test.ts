// astra's flight (kernel/src/sim/flight/) against OpenRocket's: or-js always, or-wasm with CONTRACT_WASM=1. Every
// scenario and each focused design (staging, boosters, a split cluster, each warning) flies the same options on both,
// from launch to the ground through separation, recovery and tumbling, and everything astra recorded is compared with
// OpenRocket's flight, every branch. Events must come in the same order from the same parts, their times within a
// share of a step; every channel is compared by time at astra's points, relative to the channel's largest magnitude;
// the summary figures against OpenRocket's, with the descent rate at the end of each recovery phase; the warnings
// key for key, text for text (their printed figures banded). The bands (BANDS) are the measured largest differences
// over both builds, rounded up, and only tighten.
//
// The kernel's own golden (kernel/tests/flight_golden.rs) flies some of these cases natively from buffers recorded
// here; the WASM build must print the same lines. ASTRA_WRITE_FLIGHT_FIXTURES=1 rewrites the recorded buffers (after a
// layout change), then `ASTRA_WRITE_GOLDEN=1 cargo test --test flight_golden` in engine-astra/kernel the golden.
//
// With CONTRACT_WASM=1 the two OpenRocket builds are measured against each other too, and ASTRA_FLIGHT_NUDGE=1 flies
// each case again with the wind turned by one ulp (ASTRA_FLIGHT_NUDGE=windAverage: its average raised by one ulp),
// which measures how far a last-bit difference carries in astra's own flight. Both only print.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { engineAstraDir } from '../../scripts/lib/engineCheckouts.mjs';
import { astraHelpers, buildAstraDesign, type AstraDesign, type AstraFlight } from '../../src/engine/astra/design';
import { loadKernel, type AstraKernel } from '../../src/engine/astra/kernel';
import { engine } from '../../src/engine/backend';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { EngineDesign } from '../../src/engine/contract';
import type { ComponentNode, FlightEvent, FlightResult, SimulationOptions } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { FLOWN } from './expressionCases';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 2, hookTimeout: KERNEL_TEST_TIMEOUT_MS * 2 });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const scenarios: Scenario[] = readdirSync(scenarioDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')) as Scenario);

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundles are untyped */
/** tests/contract's loadWasmEngine: the committed WASM-GC build, loaded from bytes. */
async function loadWasmEngine(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  const dir = fileURLToPath(new URL('../../public/engine/', import.meta.url));
  if (!g.TeaVM?.wasmGC) (0, eval)(readFileSync(join(dir, 'openrocket-engine.wasm-runtime.js'), 'utf8'));
  return (await g.TeaVM.wasmGC.load(readFileSync(join(dir, 'openrocket-engine.wasm')))).exports;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const TARGETS: { id: string; load: () => Promise<unknown> }[] = [
  { id: 'or-js', load: loadEngine },
  ...(process.env.CONTRACT_WASM === '1' ? [{ id: 'or-wasm', load: loadWasmEngine }] : []),
];

const kernelBytes = astraKernelBytes();
let kernel: AstraKernel;

/** A scenario's setup, and Rogers Kbf set on the design: each engine's own switch, which the contract does not carry. */
type Setup = Scenario['setup'] & { rogersKbf?: boolean };

function setUp<D extends EngineDesign | AstraDesign>(design: D, setup: Setup): D {
  for (const { mountId, motor, ignition } of setup.motors) {
    design.setMotorById(mountId, motor);
    if (ignition) design.setMotorIgnitionById(mountId, ignition.event, ignition.delay);
  }
  for (const id of setup.groundedStages) design.setStageActiveById(id, false);
  if (setup.rogersKbf) (design as unknown as { setRogersKbf(on: boolean): void }).setRogersKbf(true);
  return design;
}

interface Case {
  id: string;
  tree: Scenario['tree'];
  setup: Setup;
  options: SimulationOptions;
}

const byId = (id: string): Scenario => scenarios.find((s) => s.id === id)!;

/** A scenario's tree with every node passed through `edit`. */
function editTree(id: string, edit: (node: ComponentNode) => ComponentNode): Scenario['tree'] {
  const walk = (n: ComponentNode): ComponentNode => {
    const out = edit({ ...n });
    return out.children ? { ...out, children: out.children.map(walk) } : out;
  };
  const tree = byId(id).tree;
  return { ...tree, components: tree.components.map(walk) };
}

const simple = byId('a-simple-model-rocket');
const deploy =
  (event: string, extra: Record<string, unknown> = {}) =>
  (n: ComponentNode) =>
    n.type === 'parachute' || n.type === 'streamer' ? { ...n, deployEvent: event, ...extra } : n;

/** The options and paths the scenarios leave out. */
const FOCUSED: Case[] = [
  {
    id: 'no deployment: ballistic descent to the ground',
    tree: editTree(simple.id, deploy('never')),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'site atmosphere, gusts, a tilted rod, WGS84 and a finer step',
    tree: simple.tree,
    setup: simple.setup,
    options: {
      ...simple.flight,
      windAverage: 4,
      windStdDeviation: 1.2,
      windDirection: 1.0,
      launchRodAngle: 0.1,
      launchRodDirection: 2.0,
      launchRodLength: 1.5,
      launchLatitude: 45,
      launchLongitude: 10,
      launchAltitude: 1500,
      temperature: 300,
      pressure: 85000,
      relativeHumidity: 0.5,
      geodetic: 'wgs84',
      timeStep: 0.02,
    },
  },
  {
    id: 'forecast and wind levels, a flat Earth, constant gravity, an angle step and another seed',
    tree: editTree(simple.id, deploy('never')),
    setup: simple.setup,
    options: {
      ...simple.flight,
      launchAltitude: 200,
      temperature: 290,
      pressure: 99000,
      atmosphereLevels: [
        { altitude: 500, temperature: 287, pressure: 95500, relativeHumidity: 0.3 },
        { altitude: 1500, temperature: 281, pressure: 84500, relativeHumidity: 0.2 },
      ],
      windLevels: [
        { altitude: 0, speed: 2, direction: 0.5, stddev: 0.5 },
        { altitude: 300, speed: 6, direction: 1.2, stddev: 1 },
      ],
      windAltitudeReference: 'agl',
      geodetic: 'flat',
      gravityModel: 'constant',
      constantGravity: 9.81,
      maxAngleStep: 0.02,
      randomSeed: 7,
    },
  },
  {
    id: 'a nozzle exit diameter, a delayed launch ignition and an altitude deployment',
    tree: editTree(simple.id, (n) =>
      n.type === 'stage' ? { ...n, nozzleExitDiameter: 0.012 } : deploy('altitude', { deployAltitude: 150 })(n),
    ),
    setup: {
      ...simple.setup,
      motors: simple.setup.motors.map((m) => ({ ...m, ignition: { event: 'launch', delay: 0.5 } })),
    },
    options: simple.flight,
  },
  {
    id: 'a maximum time before apogee',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, maxTime: 3 },
  },
  {
    id: 'pods with motors and nozzles: base drag per assembly',
    tree: editTree('pods-powered-with-recovery-deployment', (n) =>
      n.type === 'stage' ? { ...n, nozzleExitDiameter: 0.01 } : n,
    ),
    setup: byId('pods-powered-with-recovery-deployment').setup,
    options: byId('pods-powered-with-recovery-deployment').flight,
  },
  {
    id: 'no fins and no deployment: unstable, it tumbles',
    tree: editTree(simple.id, (n) => ({
      ...deploy('never')(n),
      ...(n.children ? { children: n.children.filter((c) => c.type !== 'trapezoidfinset') } : {}),
    })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'no fins off a long rail after burnout: it tumbles coasting',
    tree: editTree(simple.id, (n) => ({
      ...deploy('never')(n),
      ...(n.children ? { children: n.children.filter((c) => c.type !== 'trapezoidfinset') } : {}),
    })),
    setup: simple.setup,
    options: { ...simple.flight, launchRodLength: 100 },
  },
  {
    id: 'a deployment delay after apogee',
    tree: editTree(simple.id, deploy('apogee', { deployDelay: 1.5 })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'a deployment at high speed: at launch, coasting, before apogee',
    tree: editTree(simple.id, deploy('launch', { deployDelay: 2.5 })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'a deployment under thrust: an abort',
    tree: editTree(simple.id, deploy('launch', { deployDelay: 0.5 })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'a streamer at apogee',
    tree: editTree(simple.id, (n) =>
      n.type === 'parachute'
        ? ({
            type: 'streamer',
            id: n.id,
            name: 'Streamer',
            position: n.position,
            length: n.length,
            radiusAuto: false,
            radius: n.radius,
            stripLength: 1.5,
            stripWidth: 0.04,
            cdAuto: true,
            surfaceDensity: 0.067,
            surfaceMaterialName: 'Ripstop nylon',
            deployEvent: 'apogee',
            deployAltitude: 200,
            deployDelay: 0,
          } as ComponentNode)
        : n,
    ),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: "a streamer with an automatic radius and the parachute's packed length",
    tree: editTree(simple.id, (n) =>
      n.type === 'parachute'
        ? ({
            type: 'streamer',
            id: n.id,
            name: 'Streamer',
            position: n.position,
            length: n.length,
            radiusAuto: true,
            radius: n.radius,
            stripLength: 1.5,
            stripWidth: 0.04,
            cdAuto: true,
            surfaceDensity: 0.067,
            surfaceMaterialName: 'Ripstop nylon',
            deployEvent: 'apogee',
            deployAltitude: 200,
            deployDelay: 0,
          } as ComponentNode)
        : n,
    ),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'no fins off a long rail with an apogee deployment: tumbling, then under the chute',
    tree: editTree(simple.id, (n) => ({
      ...deploy('apogee')(n),
      ...(n.children ? { children: n.children.filter((c) => c.type !== 'trapezoidfinset') } : {}),
    })),
    setup: simple.setup,
    options: { ...simple.flight, launchRodLength: 100 },
  },
  {
    id: 'a maximum time under the chute',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, maxTime: 20 },
  },
  {
    id: 'Rogers Kbf in flight',
    tree: byId('clustered-motors').tree,
    setup: { ...byId('clustered-motors').setup, rogersKbf: true },
    options: byId('clustered-motors').flight,
  },
];

/** A scenario's tree with the children `drop` names left out, everywhere. */
const without = (id: string, drop: (n: ComponentNode) => boolean): Scenario['tree'] =>
  editTree(id, (n) => (n.children ? { ...n, children: n.children.filter((c) => !drop(c)) } : n));

const three = byId('three-stage-low-power-rocket');
const two = byId('two-stage-high-power-rocket');
const parallel = byId('parallel-booster-staging');
const clustered = byId('clustered-motors');
const simpleMotor = simple.setup.motors[0]!;

/** clustered-motors' cluster split into two offset tubes, each with its own motor, as desktop's split leaves them. */
const SPLIT_CLUSTER: Case = (() => {
  const mountId = clustered.setup.motors[0]!.mountId;
  const tubes = ['split-a', 'split-b'];
  const tree = editTree(clustered.id, (n) => {
    if (!n.children?.some((c) => c.id === mountId)) return n;
    const at = n.children.findIndex((c) => c.id === mountId);
    const cluster = n.children[at]!;
    const split = tubes.map((id, i) => {
      const {
        cluster: _c,
        clusterScale: _s,
        clusterRotation: _r,
        ...single
      } = cluster as ComponentNode & {
        cluster?: string;
        clusterScale?: number;
        clusterRotation?: number;
      };
      return {
        ...single,
        id,
        name: `Split tube ${i + 1}`,
        radialPosition: 0.0105,
        radialDirection: i * Math.PI,
        children: (cluster.children ?? []).map((c) => ({ ...c, id: `${c.id}-${id}` })),
      } as ComponentNode;
    });
    return { ...n, children: [...n.children.slice(0, at), ...split, ...n.children.slice(at + 1)] };
  });
  const motor = clustered.setup.motors[0]!;
  return {
    id: 'a split cluster: two offset tubes, a motor in each',
    tree,
    setup: { ...clustered.setup, motors: tubes.map((mountId) => ({ ...motor, mountId })) },
    options: clustered.flight,
  };
})();

/** Staging the scenarios leave out: other separation events, boosters with motors, a stage that tumbles down. */
const STAGED: Case[] = [
  {
    id: 'three stages separating at each lower stage ejection charge',
    tree: editTree(three.id, (n) =>
      n.type === 'stage' && n.separationEvent ? { ...n, separationEvent: 'ejection' } : n,
    ),
    setup: three.setup,
    options: three.flight,
  },
  {
    id: 'parallel boosters with motors separating at their burnout',
    tree: editTree(parallel.id, (n) =>
      n.type === 'parallelstage' ? { ...n, separationEvent: 'burnout', separationDelay: 0.2 } : n,
    ),
    setup: {
      ...parallel.setup,
      motors: [
        ...parallel.setup.motors,
        { mountId: '9a9dc7b8-61fe-46b5-9cf6-707db20f3017', motor: simpleMotor.motor, ignition: simpleMotor.ignition },
      ],
    },
    options: parallel.flight,
  },
  SPLIT_CLUSTER,
  {
    id: 'a booster with no recovery device: it tumbles to the ground',
    tree: without(two.id, (c) => c.name === 'Booster Chute'),
    setup: two.setup,
    options: two.flight,
  },
  {
    id: 'a booster separating at apogee after a delay, its chute at the lower stage separation',
    tree: editTree(two.id, (n) => {
      if (n.type === 'stage' && n.name === 'Booster') return { ...n, separationEvent: 'apogee', separationDelay: 1 };
      if (n.name === 'Sustainer Drogue') return { ...n, deployEvent: 'lowerstageseparation', deployDelay: 0.5 };
      return n;
    }),
    setup: {
      ...two.setup,
      motors: two.setup.motors.map((m) => (m.ignition?.event === 'burnout' ? { ...m, ignition: undefined } : m)),
    },
    options: two.flight,
  },
];

/** Each warning a flight raises. */
const WARNING_CASES: Case[] = [
  {
    id: 'warning: no recovery device',
    tree: without(simple.id, (c) => c.type === 'parachute'),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'warning: a drogue and no main',
    tree: editTree(simple.id, (n) => (n.type === 'parachute' ? { ...n, drogue: true } : n)),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'warning: a large angle of attack in a strong wind',
    tree: editTree(simple.id, (n) => (n.name === 'Wadding' ? { ...n, mass: 0.05 } : n)),
    setup: simple.setup,
    options: { ...simple.flight, windAverage: 12, windStdDeviation: 2 },
  },
  {
    id: 'warning: a large angle of attack in a stronger wind',
    tree: editTree(simple.id, (n) => (n.name === 'Wadding' ? { ...n, mass: 0.08 } : n)),
    setup: simple.setup,
    options: { ...simple.flight, windAverage: 16, windStdDeviation: 2 },
  },
  {
    id: 'warning: a middle stage separating first, on the launch guide',
    tree: editTree(three.id, (n) => {
      if (n.id === three.tree.components[1]!.id) return { ...n, separationEvent: 'launch', separationDelay: 0.15 };
      if (n.id === three.tree.components[2]!.id) return { ...n, separationEvent: 'never' };
      return n;
    }),
    setup: three.setup,
    options: three.flight,
  },
  {
    id: 'warning: a deployment on the launch guide, under thrust',
    tree: editTree(simple.id, deploy('launch', { deployDelay: 0.1 })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'warning: main chute deployment speeds with a drogue',
    tree: byId('dual-parachute-deployment').tree,
    setup: byId('dual-parachute-deployment').setup,
    options: { ...byId('dual-parachute-deployment').flight, mainHighSpeedWarn: 3, mainLowSpeedWarn: 100 },
  },
  {
    id: 'warning: a deployment after landing',
    tree: editTree(simple.id, deploy('apogee', { deployDelay: 60 })),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'warning: a step in the airframe, thick fins and parallel fins',
    tree: editTree(simple.id, (n) => {
      if (n.type === 'bodytube') {
        const fins = n.children!.find((c) => c.type === 'trapezoidfinset')!;
        const thick = { ...fins, finCount: 8, thickness: 0.008 };
        const children = n.children!.map((c) => (c === fins ? thick : c));
        return {
          ...n,
          outerRadiusAuto: false,
          outerRadius: 0.0135,
          children: [...children, { ...thick, id: 'fins-2' }],
        };
      }
      return n;
    }),
    setup: simple.setup,
    options: simple.flight,
  },
  {
    id: 'warning: supersonic',
    tree: simple.tree,
    setup: { ...simple.setup, motors: [{ ...simpleMotor, motor: parallel.setup.motors[0]!.motor }] },
    options: simple.flight,
  },
];

/**
 * A stability table for a design, from its static CNa and CP (the golden's, which both engines compute alike): CN of
 * CNa times the angle, Cm of CN at the CP over the reference length, at a few Mach numbers and angles to 20 degrees.
 */
function stabilityTable(id: string, withAoa = true): string[] {
  const golden = JSON.parse(readFileSync(join(scenarioDir, '..', 'golden', `${id}.json`), 'utf8')) as {
    static: { cna: number; cp: number; refDiameter: number };
  };
  const { cna, cp, refDiameter } = golden.static;
  const rows = [withAoa ? 'Mach,AoA,CN,Cm,CP' : 'mach;cn;cm;cp'];
  for (const [mach, scale] of [
    [0, 1],
    [0.3, 1.02],
    [1, 1.3],
  ] as const) {
    if (!withAoa) {
      rows.push([mach, 0.05 * cna * scale, (0.05 * cna * scale * cp) / refDiameter, cp].join(';'));
      continue;
    }
    for (const aoa of [0, 5, 10, 20]) {
      const cn = cna * scale * ((aoa * Math.PI) / 180);
      rows.push([mach, aoa, cn, (cn * cp) / refDiameter, cp - 0.002 * aoa].join(','));
    }
  }
  return rows;
}

const DRAG_BY_MACH = ['mach,cd', '0,0.48', '0.2,0.46', '0.5,0.5', '1,0.9'];
const DRAG_BY_ANGLE = ['MACH\tAOA\tCD', '0\t0\t0.5', '0\t10\t0.8', '0.6\t0\t0.55', '0.6\t10\t0.9'];
const tubeFin = byId('tube-fin-rocket');
const dual = byId('dual-parachute-deployment');

const railButton = (id: string, offset: number): ComponentNode =>
  ({
    id,
    type: 'railbutton',
    outerDiameter: 0.01,
    totalHeight: 0.008,
    angleOffset: Math.PI / 2,
    position: { method: 'bottom', offset },
  }) as unknown as ComponentNode;
const lugAndButtons = editTree(simple.id, (n) =>
  n.children?.some((c) => c.type === 'launchlug')
    ? { ...n, children: [...n.children, railButton('railFore', -0.15), railButton('railAft', -0.01)] }
    : n,
);

/** OpenRocket's simulate beyond the plain flight: the RK6 stepper, the lookup tables, the guide-aware rod clearance and
 * the rail exit probe. */
const SIMULATE_OPTIONS: Case[] = [
  {
    id: 'RK6: a-simple-model-rocket',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, stepper: 'rk6' },
  },
  {
    id: 'RK6: two-stage-high-power-rocket',
    tree: two.tree,
    setup: two.setup,
    options: { ...two.flight, stepper: 'rk6' },
  },
  {
    id: 'a drag table by Mach number',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, dragLookup: DRAG_BY_MACH },
  },
  {
    id: 'a drag table by Mach number and angle, tab separated',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, windAverage: 5, dragLookup: DRAG_BY_ANGLE },
  },
  {
    id: 'a stability table by Mach number and angle',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, windAverage: 4, stabilityLookup: stabilityTable(simple.id) },
  },
  {
    id: 'tube fins standing apart, no table',
    tree: editTree(tubeFin.id, (n) =>
      n.type === 'tubefinset' ? { ...n, outerRadiusAuto: false, outerRadius: 0.008 } : n,
    ),
    setup: tubeFin.setup,
    options: tubeFin.flight,
  },
  {
    id: 'a stability table on tube fins: their drag still warns',
    // Narrower tubes stand apart, which the tube fin calculation warns of.
    tree: editTree(tubeFin.id, (n) =>
      n.type === 'tubefinset' ? { ...n, outerRadiusAuto: false, outerRadius: 0.008 } : n,
    ),
    setup: tubeFin.setup,
    options: { ...tubeFin.flight, stabilityLookup: stabilityTable(tubeFin.id) },
  },
  {
    id: 'a stability table by Mach number alone and a drag table: no stall angle',
    tree: tubeFin.tree,
    setup: tubeFin.setup,
    options: { ...tubeFin.flight, stabilityLookup: stabilityTable(tubeFin.id, false), dragLookup: DRAG_BY_MACH },
  },
  {
    id: 'guide-aware rod clearance off a launch lug',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, guideAwareRodClearance: true },
  },
  {
    id: 'guide-aware rod clearance on rail buttons',
    tree: dual.tree,
    setup: dual.setup,
    options: { ...dual.flight, guideAwareRodClearance: true },
  },
  {
    id: 'guide-aware rod clearance, three stages on lugs',
    tree: three.tree,
    setup: three.setup,
    options: { ...three.flight, guideAwareRodClearance: true },
  },
  // A lug and a pair of rail buttons on one tube: a rail follows the buttons, a rod the lug.
  ...(['rail', 'rod'] as const).flatMap((launcher) => [
    {
      id: `guide-aware clearance on a ${launcher}, the design carrying a lug and rail buttons`,
      tree: lugAndButtons,
      setup: simple.setup,
      options: { ...simple.flight, guideAwareRodClearance: true, launcher },
    },
    {
      id: `the rail exit probe, guide-aware, on a ${launcher}, the design carrying a lug and rail buttons`,
      tree: lugAndButtons,
      setup: simple.setup,
      options: { ...simple.flight, railExitMinSpeed: 20, guideAwareRodClearance: true, launcher },
    },
  ]),
  {
    id: 'the rail exit probe',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, railExitMinSpeed: 15 },
  },
  {
    id: 'the rail exit probe, guide-aware, on rail buttons with two stages',
    tree: two.tree,
    setup: two.setup,
    options: { ...two.flight, railExitMinSpeed: 20, guideAwareRodClearance: true },
  },
  {
    id: 'the rail exit probe at a speed never reached',
    tree: simple.tree,
    setup: simple.setup,
    options: { ...simple.flight, railExitMinSpeed: 500 },
  },
  {
    id: 'the rail exit probe with a deployment on the guide: its coast flight measures too',
    tree: editTree(simple.id, deploy('launch', { deployDelay: 0.2 })),
    setup: simple.setup,
    options: { ...simple.flight, railExitMinSpeed: 30 },
  },
];

const CASES: Case[] = [
  ...scenarios.map((s) => ({ id: s.id, tree: s.tree, setup: s.setup, options: s.flight })),
  ...FOCUSED,
  ...STAGED,
  ...WARNING_CASES,
  ...SIMULATE_OPTIONS,
];

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * OpenRocket's value of a channel at a time: its own point when it has one at that time, else linear between the two
 * around it. Null where it cannot say (past its points, or beside a point that holds nothing).
 */
function valueAt(time: number[], values: (number | null)[], t: number, from: { j: number }): number | null {
  while (from.j < time.length - 1 && time[from.j + 1]! <= t) from.j++;
  const j = from.j;
  if (time[j] === t) return values[j] ?? null;
  const a = values[j];
  const b = values[j + 1];
  if (j + 1 >= time.length || !finite(a) || !finite(b)) return null;
  return a + ((b - a) * (t - time[j]!)) / (time[j + 1]! - time[j]!);
}

/** astra's step (s) at a time: the longest step its points took in the second up to it (an event shortens the last). */
function stepAt(series: AstraFlight['series'], t: number): number {
  let dt = 0;
  series.time.forEach((ti, i) => {
    const d = series.dt?.[i];
    if (ti <= t && ti > t - 1 && finite(d)) dt = Math.max(dt, d);
  });
  return dt;
}

/** Event times closer than this (s) are the same instant; further apart, an event moved to another step. */
const SAME_INSTANT = 1e-6;

/**
 * The descent rate at the end of each recovery phase: the vertical velocity, interpolated, where the next device
 * deploys or the rocket hits the ground, for every phase after the first deployment.
 */
function descentRates(f: FlightResult): number[] {
  const ends = f.events.filter((e) => e.type === 'RECOVERY_DEVICE_DEPLOYMENT' || e.type === 'GROUND_HIT');
  const first = ends.findIndex((e) => e.type === 'RECOVERY_DEVICE_DEPLOYMENT');
  if (first < 0) return [];
  return ends.slice(first + 1).map((e) => valueAt(f.series.time, f.series.Vz!, e.time, { j: 0 }) ?? Number.NaN);
}

interface Worst {
  value: number;
  where: string;
}

/** Each figure's largest difference over every case, for the bands and for the record. */
const worst = new Map<string, Worst>();
function note(key: string, value: number, where: string): void {
  const w = worst.get(key);
  if (w === undefined || value > w.value) worst.set(key, { value, where });
}

const relative = (a: number, b: number): number => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));

/** A branch's events and series, the first's or a separated stage's. */
interface Branch {
  events: FlightEvent[];
  series: FlightResult['series'];
}

/**
 * Events that compare equal (the same time, type and source stage) leave the event queue in its heap's order, and
 * the JDK's PriorityQueue, which astra follows, breaks a tie between two children the other way from TeaVM's, which
 * both OpenRocket builds run (engine-astra/DIVERGENCE.md). So each run of events of one type at one instant is
 * compared as a set: sorted by source, and how many runs needed it counted.
 */
function tiesSorted(events: FlightEvent[]): FlightEvent[] {
  const out = [...events];
  for (let i = 0; i < out.length;) {
    let j = i + 1;
    while (j < out.length && out[j]!.type === out[i]!.type && out[j]!.time === out[i]!.time) j++;
    const run = out.slice(i, j);
    run.sort((a, b) => (`${a.source}${a.sourceId}` < `${b.source}${b.sourceId}` ? -1 : 1));
    out.splice(i, j - i, ...run);
    i = j;
  }
  return out;
}

/**
 * One branch compared: its events in order (type, source, time in steps) and every channel by time. Separated stages'
 * figures are named "separated ...", the first branch's as they are.
 */
function compareBranch(mine: Branch, theirs: Branch, prefix: string, diffs: [string, number][], bad: string[]): void {
  // How many events came out of a tie in another order.
  const reordered =
    mine.events.length === theirs.events.length
      ? mine.events.filter((e, i) => e.source !== theirs.events[i]!.source && e.type === theirs.events[i]!.type).length
      : 0;
  diffs.push([`${prefix}tied events reordered`, reordered]);
  mine = { ...mine, events: tiesSorted(mine.events) };
  const events = tiesSorted(theirs.events);
  // From the first event the two place on different steps, each flight goes on from its own instant (a chute opens,
  // a stepper changes), so a channel compared by time differs by its jump there: those points are banded apart.
  let shifted = Number.POSITIVE_INFINITY;
  if (events.length !== mine.events.length)
    bad.push(`${prefix}events: astra ${mine.events.length}, OpenRocket ${events.length}`);
  events.forEach((e, i) => {
    const m = mine.events[i];
    if (m === undefined) return;
    if (m.type !== e.type || m.source !== e.source || m.sourceId !== e.sourceId) {
      bad.push(`${prefix}event ${i}: astra ${m.type} ${m.source ?? ''}, OpenRocket ${e.type} ${e.source ?? ''}`);
      return;
    }
    // In steps: a detected event (apogee, liftoff, the guide, an altitude deployment, the ground) lands on a step,
    // scheduled ones land exactly.
    const step = stepAt(mine.series, Math.min(m.time, e.time));
    const d = Math.abs(m.time - e.time);
    diffs.push([`${prefix}event ${e.type} (steps)`, step > 0 ? d / step : d]);
    if (d > SAME_INSTANT) shifted = Math.min(shifted, m.time, e.time);
  });
  const end = mine.series.time[mine.series.time.length - 1]!;
  for (const key of Object.keys(mine.series)) {
    const a = mine.series[key]!;
    const o = theirs.series[key];
    if (o === undefined) {
      bad.push(`${prefix}series ${key}: OpenRocket has none`);
      continue;
    }
    let scale = 0;
    theirs.series.time.forEach((t, i) => {
      const v = o[i];
      if (t <= end && finite(v)) scale = Math.max(scale, Math.abs(v));
    });
    const from = { j: 0 };
    let rel = 0;
    let after: number | null = null;
    mine.series.time.forEach((t, i) => {
      const x = a[i];
      const y = valueAt(theirs.series.time, o, t, from);
      const moved = t >= shifted;
      if (!moved && theirs.series.time[from.j] === t && finite(x) !== finite(y))
        bad.push(`${prefix}series ${key} at ${t}: astra ${x}, OpenRocket ${y}`);
      if (!finite(x) || !finite(y)) return;
      const d = Math.abs(x - y);
      const r = d === 0 ? 0 : scale > 0 ? d / scale : Number.POSITIVE_INFINITY;
      if (moved) after = Math.max(after ?? 0, r);
      else rel = Math.max(rel, r);
    });
    diffs.push([`${prefix}series ${key}`, rel]);
    if (after !== null) diffs.push([`${prefix}series ${key} (shifted)`, after]);
  }
}

/** A warning's text with its figure (an angle or a speed) taken out, and the figure. */
function warningFigure(text: string): { text: string; figure: number | null } {
  const m = /^(.*?)(-?\d+(?:\.\d+)?)(°\)| m\/s\))(.*)$/.exec(text);
  return m === null ? { text, figure: null } : { text: `${m[1]}#${m[3]}${m[4]}`, figure: Number(m[2]) };
}

/**
 * The flight's warnings: each key, priority, sources and text equal and in order, but for the figure a LargeAOA or a
 * deployment speed prints, held to "warning figure", relative.
 */
function compareWarnings(mine: FlightResult, theirs: FlightResult, diffs: [string, number][], bad: string[]): void {
  const a = mine.warnings ?? [];
  const b = theirs.warnings ?? [];
  if (a.length !== b.length || (mine.warningTexts ?? []).length !== (theirs.warningTexts ?? []).length) {
    bad.push(`warnings: astra ${JSON.stringify(a)}, OpenRocket ${JSON.stringify(b)}`);
    return;
  }
  a.forEach((w, i) => {
    const o = b[i]!;
    const x = warningFigure(w.message);
    const y = warningFigure(o.message);
    const textOf = (t: string) => warningFigure(t).text;
    if (
      w.key !== o.key ||
      w.priority !== o.priority ||
      JSON.stringify(w.sourceIds) !== JSON.stringify(o.sourceIds) ||
      x.text !== y.text ||
      textOf(mine.warningTexts![i]!) !== textOf(theirs.warningTexts![i]!)
    ) {
      bad.push(`warning ${i}: astra ${JSON.stringify(w)}, OpenRocket ${JSON.stringify(o)}`);
    } else if (x.figure !== null && y.figure !== null) {
      diffs.push(['warning figure', relative(x.figure, y.figure)]);
    }
  });
}

/** astra's own warnings, which OpenRocket never raises: each a check at a stage separation. */
const ASTRA_OWN_WARNINGS = new Set(['SEPARATION_UNDER_THRUST']);

/**
 * A flight without astra's own warnings, for comparing with OpenRocket's: each left out of the warnings and their
 * texts, with one SIM_WARN of the first branch at a stage separation's time (a SIM_WARN names no source, so any of
 * those at that instant is the same).
 */
function withoutOwnWarnings(f: AstraFlight): AstraFlight {
  const own = (f.warnings ?? []).filter((w) => ASTRA_OWN_WARNINGS.has(w.key)).length;
  if (own === 0) return f;
  const separations = new Set(f.events.filter((e) => e.type === 'STAGE_SEPARATION').map((e) => e.time));
  const drop = (events: FlightEvent[]): FlightEvent[] => {
    let left = own;
    return events.filter((e) => !(left > 0 && e.type === 'SIM_WARN' && separations.has(e.time) && left-- > 0));
  };
  const warnings = (f.warnings ?? []).filter((w) => !ASTRA_OWN_WARNINGS.has(w.key));
  const branches = f.branches?.map((b, i) => (i === 0 ? { ...b, events: drop(b.events) } : b));
  return {
    ...f,
    warnings,
    warningTexts: warnings.map((w) => w.message),
    events: drop(f.events),
    ...(branches === undefined ? {} : { branches }),
  };
}

/** Every comparison of one case, as figure name and difference; `bad` lists what cannot be banded at all. */
function compare(
  mine: AstraFlight,
  theirs: FlightResult,
  summary = true,
): { diffs: [string, number][]; bad: string[] } {
  const diffs: [string, number][] = [];
  const bad: string[] = [];
  mine = withoutOwnWarnings(mine);
  compareBranch(mine, theirs, '', diffs, bad);
  const branches = mine.branches ?? [];
  const theirBranches = theirs.branches ?? [];
  if (branches.length !== theirBranches.length)
    bad.push(`branches: astra ${branches.length}, OpenRocket ${theirBranches.length}`);
  branches.forEach((b, i) => {
    const o = theirBranches[i];
    if (o === undefined) return;
    if (b.name !== o.name) bad.push(`branch ${i}: astra ${b.name}, OpenRocket ${o.name}`);
    // The first branch is the flight's own, compared above.
    if (i > 0) compareBranch(b, o, 'separated ', diffs, bad);
  });
  compareWarnings(mine, theirs, diffs, bad);
  if (!summary) return { diffs, bad };
  const s = mine.summary;
  const o = theirs.summary;
  // A figure astra leaves out (null or NaN) must be one OpenRocket leaves out too.
  const figure = (key: string, a: number | null, b: number | null, scale?: number) => {
    if (finite(a) !== finite(b)) bad.push(`summary ${key}: astra ${a}, OpenRocket ${b}`);
    else if (finite(a) && finite(b))
      diffs.push([`summary ${key}`, scale === undefined ? relative(a, b) : Math.abs(a - b) / scale]);
  };
  figure('maxAltitude', s.maxAltitude, o.maxAltitude);
  figure('maxVelocity', s.maxVelocity, o.maxVelocity);
  figure('maxMachNumber', s.maxMachNumber, o.maxMachNumber);
  figure('maxAcceleration', s.maxAcceleration, o.maxAcceleration);
  figure('launchRodVelocity', s.launchRodVelocity, o.launchRodVelocity);
  figure('deploymentVelocity', s.deploymentVelocity, o.deploymentVelocity);
  figure('flightTime', s.flightTime, o.flightTime);
  figure('groundHitVelocity', s.groundHitVelocity, o.groundHitVelocity);
  if ('railLengthNeeded' in s !== 'railLengthNeeded' in o) bad.push('summary railLengthNeeded: asked of one only');
  figure('railLengthNeeded', s.railLengthNeeded ?? null, o.railLengthNeeded ?? null);
  // In steps of astra's integrator at the time: apogee lands on a step.
  const step = stepAt(mine.series, s.timeToApogee);
  figure('timeToApogee (steps)', s.timeToApogee, o.timeToApogee, step);
  figure('optimumDelay (steps)', s.optimumDelay, o.optimumDelay, step);
  const mineRates = descentRates(mine);
  const theirRates = descentRates(theirs);
  if (mineRates.length !== theirRates.length)
    bad.push(`descent rates: astra ${mineRates.join(', ')}, OpenRocket ${theirRates.join(', ')}`);
  mineRates.forEach((r, i) => figure('descentRate', r, theirRates[i]!));
  return { diffs, bad };
}

/**
 * The bands, each the largest difference measured over both builds and every case, rounded up. Events in steps of
 * astra's integrator; series relative to the channel's largest magnitude; summary figures relative.
 *
 * On the launch guide the two agree to the last bit or two, so the guide's events land on the same steps. Their last
 * bits differ from the start: libm's transcendentals are not the browser's (OpenRocket's builds share the browser's),
 * and degrees convert as java.lang.Math defines it, not as TeaVM does. A flight's attitude carries a last-bit
 * difference a long way: at a small angle of attack, acos amplifies it, and a rolling rocket's weathercocking grows
 * it. ASTRA_FLIGHT_NUDGE measures that in astra alone: a wind turned by one ulp moves simulation-extensions'
 * stability by 0.12 of its range, CNa by 0.11 and the acceleration by 1.3e-3 before apogee. So the angle-dependent
 * channels (stability, CP, CNa and the moment and damping coefficients, the rates and the angles) carry wide bands,
 * while what the trajectory integrates (altitude, velocity, Mach, position), the mass, the thrust, the events and the
 * summary stay close (engine-astra/DIVERGENCE.md).
 *
 * Under a recovery device or tumbling, the steppers read no angle: where the two flights reach a deployment or a
 * tumble from the same step, every later event, descent rate and point agrees to the last bits. Where a detected
 * event (apogee above all, whose flat top lands within a share of a step) comes a step apart, each flight goes on
 * from its own instant: the chute opens at another time, the Euler steps fall on another grid, an altitude deployment
 * comes on another step, and a channel compared by time differs by its whole jump at each of them. Those points are
 * held to the "(shifted)" bands. They measure the step, not the physics: the nudge moves simulation-scripting's
 * apogee by 0.19 of a step, and its shifted acceleration by 0.71 and drag coefficient by 0.86 of their range; or-js
 * and or-wasm, a last bit apart, differ by 0.99 and 0.86 on the same flight.
 */
const BANDS: Record<string, number> = {
  'event LAUNCH (steps)': 0,
  'event IGNITION (steps)': 0,
  'event LIFTOFF (steps)': 0,
  'event LAUNCHROD (steps)': 0,
  'event BURNOUT (steps)': 0,
  'event EJECTION_CHARGE (steps)': 0,
  'event SIM_ABORT (steps)': 0,
  'event TUMBLE (steps)': 0,
  'event APOGEE (steps)': 0.8,
  'event RECOVERY_DEVICE_DEPLOYMENT (steps)': 0.3,
  'event GROUND_HIT (steps)': 0.4,
  'event SIMULATION_END (steps)': 0.4,
  // A separation scheduled from an apogee that lands within a last bit of OpenRocket's.
  'event STAGE_SEPARATION (steps)': 2e-10,
  // A warning comes when the status records it: at a step's start or a sub-step's, which a last bit moves.
  'event SIM_WARN (steps)': 2e-4,
  // The split cluster's two burnouts at one instant: the JDK's heap gives them in the other order (DIVERGENCE.md).
  'tied events reordered': 2,
  // The angle a LargeAOA prints and the speeds the deployment warnings print, to their last printed digit.
  'warning figure': 0,
  'summary launchRodVelocity': 2e-16,
  // The rail exit probe's rod: the crossing interpolated on the guide, where the two agree to the last bit.
  'summary railLengthNeeded': 0,
  // two-stage-high-power-rocket: its largest acceleration falls in the booster's burn, on a point a last bit apart.
  'summary maxAcceleration': 1e-13,
  'summary maxVelocity': 3e-7,
  'summary maxAltitude': 2e-6,
  'summary maxMachNumber': 3e-6,
  // What a flight under its devices reaches, after an apogee that may come a step apart (see above).
  'summary deploymentVelocity': 6e-5,
  'summary descentRate': 6e-5,
  'summary groundHitVelocity': 7e-5,
  'summary flightTime': 6e-4,
  'summary timeToApogee (steps)': 0.8,
  'summary optimumDelay (steps)': 0.8,
  // Fixed for the flight.
  'series time': 0,
  'series Lr': 0,
  'series Ar': 0,
  'series Cτs': 0,
  // The motors and the mass, which follow time alone; differences come from points at different times, which a
  // staged flight's burns bring out (three-stage-low-power-rocket, and two-stage-high-power-rocket's booster
  // separating at apogee): or-js and or-wasm differ by 1.4e-8 in the motor mass, 7.5e-9 in the mass and 6.8e-7 in
  // the thrust on the same flights.
  'series mass': 8e-9,
  'series mp': 2e-8,
  'series Ir': 1e-8,
  'series Il': 3e-7,
  'series cgLocation': 2e-7,
  'series thrust': 6e-6,
  'series Fta': 8e-8,
  // The trajectory and the air it flies through. The supersonic flight (a model rocket on an I motor, past Mach 2)
  // turns its attitude chaotic: flown with the wind a last bit turned, astra moves its own Py by 0.38 of its range,
  // its latitude by 2.1e-8 and its gravity by 1.0e-8, past what it differs from OpenRocket by. A stability table on
  // tube fins standing apart weathercocks hard off the guide, and after burnout its steps fall a last bit apart:
  // flown with the wind's average a last bit larger, astra moves its own velocity by 1.6e-4 of its range, its drag by
  // 3.4e-4, its Coriolis acceleration by 1.8e-4 and its angle of attack by 1.1e-2.
  'series altitude': 5e-5,
  'series ha': 5e-5,
  'series velocity': 4e-4,
  'series Vz': 2e-4,
  'series Vl': 4e-3,
  'series mach': 6e-4,
  'series R': 6e-4,
  'series Px': 6e-4,
  'series Py': 9e-2,
  'series Pl': 2e-4,
  'series θl': 7e-3,
  'series φ': 8e-9,
  'series λ': 3e-9,
  'series g': 1e-8,
  'series T': 1e-6,
  'series P': 7e-6,
  'series ρ': 7e-6,
  'series Vs': 6e-7,
  'series Vw': 2e-2,
  'series θw': 3e-3,
  'series Twr': 9e-6,
  'series Ac': 4e-4,
  'series acceleration': 2e-3,
  'series Az': 1e-3,
  'series Abz': 2e-4,
  'series drag': 4e-4,
  'series Cd': 9e-4,
  'series Cdf': 2e-3,
  'series Cdp': 5e-4,
  'series Cdb': 6e-5,
  'series Cda': 5e-3,
  'series dt': 0.9,
  // The attitude, and everything that reads the angle of attack or the rates. The supersonic flight's nudge moves
  // its own Aby by 1.0 of the range, Ay 0.95, dΨ 1.1 and dθ 0.74; three-stage-low-power-rocket's yaw moment
  // coefficient differs between or-js and or-wasm by 1.3 of its range.
  'series aoa': 5e-3,
  'series Θ': 2e-3,
  'series Φ': 0.8,
  'series dΦ': 0.4,
  'series dθ': 0.7,
  'series dΨ': 0.5,
  'series Ax': 0.2,
  'series Ay': 0.5,
  'series Al': 0.2,
  'series Abx': 0.7,
  'series Aby': 0.6,
  'series stability': 0.6,
  'series cpLocation': 0.2,
  'series CNα': 0.2,
  'series Cn': 0.2,
  'series Cθ': 0.3,
  'series CτΨ': 2,
  'series CτΦ': 0.3,
  'series CfΦ': 3e-2,
  'series CζΦ': 0.2,
  'series Cζθ': 0.2,
  'series Cdm': 0.3,
  'series Cdm_aero': 0.3,
  'series Cdm_prop': 6e-2,
  'series Ccm': 0.5,
  'series ζ': 6e-2,
  'series ωn': 0.3,
  // After the first event the two place a step apart (see above). Fixed, and the motors and the mass, burned out by
  // then: no difference.
  'series time (shifted)': 0,
  'series Lr (shifted)': 0,
  'series Ar (shifted)': 0,
  'series Cτs (shifted)': 0,
  'series mass (shifted)': 0,
  'series mp (shifted)': 0,
  'series Ir (shifted)': 0,
  'series Il (shifted)': 0,
  'series cgLocation (shifted)': 0,
  'series thrust (shifted)': 0,
  'series Fta (shifted)': 0,
  'series Twr (shifted)': 0,
  'series Cdm_prop (shifted)': 0,
  'series CfΦ (shifted)': 0,
  // The trajectory, a deployment or a ground hit apart.
  'series altitude (shifted)': 3e-4,
  'series ha (shifted)': 3e-4,
  'series velocity (shifted)': 2e-2,
  'series Vz (shifted)': 2e-2,
  'series Vl (shifted)': 2e-3,
  'series mach (shifted)': 2e-2,
  'series R (shifted)': 2e-2,
  'series Px (shifted)': 6e-4,
  'series Py (shifted)': 9e-2,
  'series Pl (shifted)': 2e-4,
  'series θl (shifted)': 0.2,
  'series φ (shifted)': 8e-9,
  'series λ (shifted)': 3e-9,
  'series g (shifted)': 3e-7,
  'series T (shifted)': 2e-5,
  'series P (shifted)': 8e-5,
  'series ρ (shifted)': 7e-5,
  'series Vs (shifted)': 8e-6,
  'series Vw (shifted)': 2e-2,
  'series θw (shifted)': 3e-3,
  'series Ac (shifted)': 2e-2,
  'series dt (shifted)': 0.4,
  // A chute opening at another instant: the acceleration and drag jump there, and the drag coefficient with them.
  'series acceleration (shifted)': 1,
  'series Az (shifted)': 1,
  'series Ax (shifted)': 7e-2,
  'series Ay (shifted)': 3e-2,
  'series Al (shifted)': 6e-2,
  'series Abx (shifted)': 1,
  'series Aby (shifted)': 1,
  'series Abz (shifted)': 0.9,
  'series drag (shifted)': 0.9,
  'series Cd (shifted)': 0.9,
  'series Cdf (shifted)': 0.2,
  'series Cdp (shifted)': 0.9,
  'series Cdb (shifted)': 0.2,
  'series Cda (shifted)': 0.9,
  // The attitude, up to the deployment, and on the ground. A rocket weathercocking in a strong wind (the large angle
  // of attack warning) rolls and yaws chaotically: flown with the wind a last bit turned, astra moves its own yaw
  // moment coefficient by 1.7 of the range, its roll rate 0.80, its yaw rate 0.15.
  'series aoa (shifted)': 4e-3,
  'series Θ (shifted)': 8e-3,
  'series Φ (shifted)': 0.8,
  'series dΦ (shifted)': 0.9,
  'series dθ (shifted)': 2e-2,
  'series dΨ (shifted)': 0.3,
  'series stability (shifted)': 0.3,
  'series cpLocation (shifted)': 0.2,
  'series CNα (shifted)': 0.2,
  'series Cn (shifted)': 0.2,
  'series Cθ (shifted)': 0.3,
  'series CτΨ (shifted)': 2,
  'series CτΦ (shifted)': 2e-4,
  'series CζΦ (shifted)': 2e-4,
  'series Cζθ (shifted)': 2e-2,
  'series Cdm (shifted)': 3e-3,
  'series Cdm_aero (shifted)': 3e-3,
  'series Ccm (shifted)': 2e-3,
  'series ζ (shifted)': 2e-2,
  'series ωn (shifted)': 2e-3,
  // The separated stages' branches. Each flies from a copy of the flight at its separation, and every one measured
  // (the five staged scenarios, three-stage separating at each ejection charge, the parallel boosters, the boosters
  // that tumble, separate at apogee or deploy before separating, the middle stage separating first) flies within a
  // few last bits of OpenRocket's until a detected event lands a share of a step apart (the parallel boosters'
  // apogee, 0.01 of a step), and stays close after it: none of them weathercocks long enough to wander.
  'separated event APOGEE (steps)': 0.01,
  'separated event BURNOUT (steps)': 0,
  'separated event EJECTION_CHARGE (steps)': 0,
  'separated event GROUND_HIT (steps)': 8e-5,
  'separated event IGNITION (steps)': 0,
  'separated event LAUNCHROD (steps)': 0,
  'separated event RECOVERY_DEVICE_DEPLOYMENT (steps)': 4e-10,
  'separated event SIMULATION_END (steps)': 8e-5,
  'separated event SIM_ABORT (steps)': 0,
  'separated event SIM_WARN (steps)': 0,
  'separated event STAGE_SEPARATION (steps)': 2e-10,
  'separated event TUMBLE (steps)': 0,
  'separated tied events reordered': 0,
  'separated series Abx': 2e-8,
  'separated series Aby': 2e-5,
  'separated series Abz': 7e-9,
  'separated series Ac': 2e-10,
  'separated series Al': 7e-9,
  'separated series Ar': 0,
  'separated series Ax': 7e-9,
  'separated series Ay': 2e-5,
  'separated series Az': 4e-9,
  'separated series CNα': 4e-9,
  'separated series Ccm': 9e-11,
  'separated series Cd': 4e-10,
  'separated series Cda': 2e-9,
  'separated series Cdb': 4e-10,
  'separated series Cdf': 3e-10,
  'separated series Cdm': 4e-11,
  'separated series Cdm_aero': 4e-11,
  'separated series Cdm_prop': 7e-10,
  'separated series Cdp': 4e-10,
  'separated series CfΦ': 0,
  'separated series Cn': 1e-8,
  'separated series CζΦ': 0,
  'separated series Cζθ': 8e-8,
  'separated series Cθ': 2e-8,
  'separated series Cτs': 0,
  'separated series CτΦ': 0,
  'separated series CτΨ': 5e-8,
  'separated series Fta': 0,
  'separated series Il': 2e-8,
  'separated series Ir': 1e-8,
  'separated series Lr': 0,
  'separated series P': 6e-13,
  'separated series Pl': 8e-10,
  'separated series Px': 8e-10,
  'separated series Py': 2e-6,
  'separated series R': 2e-9,
  'separated series T': 2e-13,
  'separated series Twr': 3e-11,
  'separated series Vl': 3e-9,
  'separated series Vs': 6e-14,
  'separated series Vw': 0,
  'separated series Vz': 2e-10,
  'separated series acceleration': 3e-9,
  'separated series altitude': 3e-11,
  'separated series aoa': 6e-9,
  'separated series cgLocation': 5e-9,
  'separated series cpLocation': 4e-10,
  'separated series drag': 3e-9,
  'separated series dt': 9e-9,
  'separated series dΦ': 4e-7,
  'separated series dΨ': 2e-6,
  'separated series dθ': 3e-9,
  'separated series g': 2e-15,
  'separated series ha': 3e-11,
  'separated series mach': 2e-10,
  'separated series mass': 1e-8,
  'separated series mp': 6e-9,
  'separated series stability': 5e-9,
  'separated series thrust': 3e-11,
  'separated series time': 0,
  'separated series velocity': 2e-10,
  'separated series Θ': 1e-8,
  'separated series Φ': 7e-10,
  'separated series ζ': 8e-11,
  'separated series θl': 2e-7,
  'separated series θw': 0,
  'separated series λ': 3e-15,
  'separated series ρ': 5e-13,
  'separated series φ': 3e-15,
  'separated series ωn': 2e-11,
  'separated series Abx (shifted)': 2e-6,
  'separated series Aby (shifted)': 2e-6,
  'separated series Abz (shifted)': 2e-5,
  'separated series Ac (shifted)': 3e-5,
  'separated series Al (shifted)': 3e-7,
  'separated series Ar (shifted)': 0,
  'separated series Ax (shifted)': 3e-7,
  'separated series Ay (shifted)': 2e-7,
  'separated series Az (shifted)': 3e-6,
  'separated series CNα (shifted)': 0,
  'separated series Cd (shifted)': 0,
  'separated series Cda (shifted)': 0,
  'separated series Cdb (shifted)': 0,
  'separated series Cdf (shifted)': 0,
  'separated series Cdp (shifted)': 0,
  'separated series Il (shifted)': 0,
  'separated series Ir (shifted)': 0,
  'separated series Lr (shifted)': 0,
  'separated series P (shifted)': 2e-7,
  'separated series Pl (shifted)': 2e-5,
  'separated series Px (shifted)': 2e-5,
  'separated series Py (shifted)': 2e-5,
  'separated series R (shifted)': 4e-6,
  'separated series T (shifted)': 4e-8,
  'separated series Twr (shifted)': 0,
  'separated series Vl (shifted)': 3e-5,
  'separated series Vs (shifted)': 2e-8,
  'separated series Vw (shifted)': 0,
  'separated series Vz (shifted)': 3e-5,
  'separated series acceleration (shifted)': 3e-6,
  'separated series altitude (shifted)': 8e-6,
  'separated series cgLocation (shifted)': 0,
  'separated series cpLocation (shifted)': 0,
  'separated series drag (shifted)': 9e-6,
  'separated series dt (shifted)': 0.3,
  'separated series g (shifted)': 6e-10,
  'separated series ha (shifted)': 8e-6,
  'separated series mach (shifted)': 3e-5,
  'separated series mass (shifted)': 0,
  'separated series mp (shifted)': 0,
  'separated series stability (shifted)': 0,
  'separated series thrust (shifted)': 0,
  'separated series time (shifted)': 0,
  'separated series velocity (shifted)': 3e-5,
  'separated series Θ (shifted)': 1e-8,
  'separated series Φ (shifted)': 4e-11,
  'separated series θl (shifted)': 6e-7,
  'separated series θw (shifted)': 0,
  'separated series λ (shifted)': 7e-11,
  'separated series ρ (shifted)': 2e-7,
  'separated series φ (shifted)': 3e-14,
};

afterAll(() => __setEngineForTests(null));

/** OpenRocket's flight shaped like astra's, to measure the two OpenRocket builds against each other. */
function asAstra(or: FlightResult, astra: AstraFlight): AstraFlight {
  return { ...or, end: astra.end, branchEnds: astra.branchEnds };
}

describe.each(TARGETS)('astra flights on $id', (target) => {
  type Engine = Parameters<typeof __setEngineForTests>[0];
  let own: Engine = null;
  let jsEngine: Engine = null;
  beforeAll(async () => {
    if (target.id === 'or-wasm') jsEngine = (await loadEngine()) as Engine;
    own = (await target.load()) as Engine;
    __setEngineForTests(own);
    kernel = await loadKernel(kernelBytes);
  });
  afterAll(() => {
    for (const [k, w] of [...worst].sort()) console.info(`${target.id} ${k}: ${w.value.toExponential(2)} (${w.where})`);
    worst.clear();
  });

  it.each(CASES.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const fly = () => {
      engine().reset();
      return setUp(engine().build(c.tree), c.setup).simulate({ ...c.options, series: 'full' });
    };
    const theirs = fly();
    const mine = setUp(buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' }), c.setup).flight({
      ...c.options,
      series: 'full',
    });
    const { diffs, bad } = compare(mine, theirs);
    for (const [k, v] of diffs) note(k, v, c.id);
    const nudge = process.env.ASTRA_FLIGHT_NUDGE;
    if (nudge === '1' || nudge === 'windAverage') {
      // The same flight with the wind turned (or, with ASTRA_FLIGHT_NUDGE=windAverage, strengthened) by one ulp: how
      // far astra moves itself from a last-bit difference.
      const key = nudge === '1' ? 'windDirection' : 'windAverage';
      const bits = new DataView(new ArrayBuffer(8));
      bits.setFloat64(0, c.options[key] ?? (key === 'windDirection' ? Math.PI / 2 : 0));
      bits.setBigUint64(0, bits.getBigUint64(0) + 1n);
      const nudged = setUp(buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' }), c.setup).flight({
        ...c.options,
        [key]: bits.getFloat64(0),
        series: 'full',
      });
      for (const [k, v] of compare(mine, nudged, false).diffs) note(`astra nudged ${k}`, v, c.id);
    }
    if (jsEngine !== null) {
      __setEngineForTests(jsEngine);
      const js = fly();
      __setEngineForTests(own);
      for (const [k, v] of compare(asAstra(theirs, mine), js, false).diffs) note(`or-js vs or-wasm ${k}`, v, c.id);
    }
    expect(bad).toEqual([]);
    const over = diffs
      .filter(([k, v]) => !(v <= (BANDS[k] ?? Number.NEGATIVE_INFINITY)))
      .map(([k, v]) => `${k}: ${v.toExponential(2)} over ${BANDS[k] ?? 'no band'}`);
    expect(over).toEqual([]);
  });

  // The parity cases above would pass if the launcher changed nothing; on this design it must. The rail exit probe's
  // length is interpolated, where the guide exit lands on a step end that both launchers can share.
  it('needs another length from a rail than from a rod, on a design with a lug and rail buttons', () => {
    const need = (launcher: 'rail' | 'rod') =>
      setUp(buildAstraDesign(lugAndButtons, { kernel, lengthUnit: () => 'cm' }), simple.setup).flight({
        ...simple.flight,
        guideAwareRodClearance: true,
        railExitMinSpeed: 20,
        launcher,
        series: 'full',
      }).summary.railLengthNeeded!;
    expect(Math.abs(need('rail') - need('rod'))).toBeGreaterThan(1e-3);
  });

  // astra's own check: the middle stage separates on the guide with its motor burning, which OpenRocket never flags.
  it('warns of a stage separating under thrust, which OpenRocket does not', () => {
    const c = CASES.find((k) => k.id === 'warning: a middle stage separating first, on the launch guide')!;
    const flight = setUp(buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' }), c.setup).flight({
      ...c.options,
      series: 'full',
    });
    const own = flight.warnings!.filter((w) => w.key === 'SEPARATION_UNDER_THRUST');
    expect(own).toEqual([
      {
        key: 'SEPARATION_UNDER_THRUST',
        message: '[Warning.SEPARATION_UNDER_THRUST]',
        priority: 'HIGH',
      },
    ]);
    engine().reset();
    const theirs = setUp(engine().build(c.tree), c.setup).simulate({ ...c.options, series: 'full' });
    expect((theirs.warnings ?? []).some((w) => w.key === 'SEPARATION_UNDER_THRUST')).toBe(false);
    // Staged flights that separate once a stage burns out never warn of it.
    for (const id of [
      'RK6: two-stage-high-power-rocket',
      'three stages separating at each lower stage ejection charge',
    ]) {
      const staged = CASES.find((k) => k.id === id)!;
      const quiet = setUp(buildAstraDesign(staged.tree, { kernel, lengthUnit: () => 'cm' }), staged.setup).flight({
        ...staged.options,
        series: 'full',
      });
      expect(quiet.branches!.length, id).toBeGreaterThan(1);
      expect(
        quiet.warnings!.some((w) => w.key === 'SEPARATION_UNDER_THRUST'),
        id,
      ).toBe(false);
    }
  });

  it("leaves the design's static reads as OpenRocket's simulate leaves them: it flies a copy", () => {
    const c = CASES.find((k) => k.id.startsWith('a streamer with an automatic radius'))!;
    engine().reset();
    const theirs = setUp(engine().build(c.tree), c.setup);
    theirs.simulate(c.options);
    const mine = setUp(buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' }), c.setup);
    mine.flight(c.options);
    const a = mine.staticInfo();
    const b = theirs.staticInfo();
    expect(relative(a.cg, b.cg)).toBeLessThanOrEqual(1e-12);
    expect(relative(a.mass, b.mass)).toBeLessThanOrEqual(1e-12);
  });
});

/** The cases the kernel's golden records, by file name. */
const GOLDEN = [
  'a-simple-model-rocket',
  'simulation-extensions',
  'dual-parachute-deployment',
  'pods-powered-with-recovery-deployment',
  'a deployment delay after apogee',
  'a deployment at high speed: at launch, coasting, before apogee',
  'a streamer at apogee',
  'no fins off a long rail with an apogee deployment: tumbling, then under the chute',
  'no deployment: ballistic descent to the ground',
  'site atmosphere, gusts, a tilted rod, WGS84 and a finer step',
  'forecast and wind levels, a flat Earth, constant gravity, an angle step and another seed',
  'a nozzle exit diameter, a delayed launch ignition and an altitude deployment',
  'pods with motors and nozzles: base drag per assembly',
  'no fins and no deployment: unstable, it tumbles',
  'no fins off a long rail after burnout: it tumbles coasting',
  'two-stage-high-power-rocket',
  'three-stage-low-power-rocket',
  'parallel boosters with motors separating at their burnout',
  'a split cluster: two offset tubes, a motor in each',
  'warning: a middle stage separating first, on the launch guide',
  'warning: a deployment after landing',
  "a streamer with an automatic radius and the parachute's packed length",
  'RK6: two-stage-high-power-rocket',
  'a drag table by Mach number and angle, tab separated',
  'a stability table on tube fins: their drag still warns',
  'a stability table by Mach number alone and a drag table: no stall angle',
  'guide-aware rod clearance on rail buttons',
  'the rail exit probe, guide-aware, on rail buttons with two stages',
  'the rail exit probe with a deployment on the guide: its coast flight measures too',
  'custom expressions: two-stage-high-power-rocket',
  'custom expressions: dual-parachute-deployment',
];

/**
 * The golden's own cases: the custom expressions calculated during the flight, staged (each branch's series, the
 * booster's copied from the rocket's at separation) and under the chutes (the ground stepper's time step rewritten).
 */
const EXPRESSION_CASES: Case[] = [
  {
    id: 'custom expressions: two-stage-high-power-rocket',
    tree: two.tree,
    setup: two.setup,
    options: { ...two.flight, expressions: FLOWN },
  },
  {
    id: 'custom expressions: dual-parachute-deployment',
    tree: dual.tree,
    setup: dual.setup,
    options: { ...dual.flight, expressions: FLOWN },
  },
];

// The recorded buffers live in the engine-astra checkout; without one the golden is skipped.
const engineAstra = engineAstraDir();
const flightsDir = engineAstra && join(engineAstra, 'kernel/tests/flights');
const slug = (id: string): string =>
  id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

describe.skipIf(!flightsDir)('the flight golden: the WASM build against the native one', () => {
  beforeAll(async () => {
    kernel = await loadKernel(kernelBytes);
  });

  it('flies the recorded buffers to the lines the native build printed', () => {
    const write = process.env.ASTRA_WRITE_FLIGHT_FIXTURES === '1';
    const dir = flightsDir!;
    if (write) mkdirSync(dir, { recursive: true });
    const lines: string[] = [];
    for (const id of [...GOLDEN].sort((a, b) => (slug(a) < slug(b) ? -1 : 1))) {
      const c = [...CASES, ...EXPRESSION_CASES].find((k) => k.id === id)!;
      const buffers = setUp(buildAstraDesign(c.tree, { kernel, lengthUnit: () => 'cm' }), c.setup).flightBuffers(
        c.options,
      );
      const model = new Uint8Array(buffers.model);
      // A flight asking for the rail exit probe records the probe's flight too, under its own name.
      const flights: [string, Uint8Array][] = [[slug(id), new Uint8Array(buffers.options)]];
      if (buffers.probe !== null) flights.push([`${slug(id)}-probe`, new Uint8Array(buffers.probe)]);
      for (const [name, options] of flights) {
        const modelFile = join(dir, `${name}.model.bin`);
        const optionsFile = join(dir, `${name}.options.bin`);
        if (write) {
          writeFileSync(modelFile, model);
          writeFileSync(optionsFile, options);
        } else {
          // The recorded buffers are what the front end compiles today.
          const rerun = `${name}: rerun with ASTRA_WRITE_FLIGHT_FIXTURES=1`;
          expect(new Uint8Array(readFileSync(modelFile)), rerun).toEqual(model);
          expect(new Uint8Array(readFileSync(optionsFile)), rerun).toEqual(options);
        }
        // kernel/tests/flight_golden.rs's line (kernel/src/golden.rs), printed by the .wasm.
        lines.push(astraHelpers.flightGoldenLine(kernel, name, model, options));
      }
    }
    if (write) return;
    const golden = readFileSync(join(dir, 'golden.txt'), 'utf8').replace(/\r\n/g, '\n');
    expect(`${lines.join('\n')}\n`).toBe(golden);
  });
});
