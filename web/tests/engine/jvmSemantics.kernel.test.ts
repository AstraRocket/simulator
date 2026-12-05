import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEngine } from '../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

// Both builds must answer as desktop OpenRocket does. Every expected value below is what the JVM
// build of the same sources returns for the same bridge calls. engine-java/src/teavm holds the
// TeaVM plugin these pin; CoastFailureProbe in engine-java/src/api the coast case.

/* eslint-disable @typescript-eslint/no-explicit-any -- the TeaVM bundle is untyped */

const PUBLIC_ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'engine');

async function loadWasm(): Promise<any> {
  const g = globalThis as any;
  g.$rt_putStdoutCustom ??= () => {};
  g.$rt_putStderrCustom ??= () => {};
  if (!g.TeaVM?.wasmGC) {
    await import(pathToFileURL(join(PUBLIC_ENGINE, 'openrocket-engine.wasm-runtime.js')).href);
  }
  const bytes = readFileSync(join(PUBLIC_ENGINE, 'openrocket-engine.wasm'));
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return (await g.TeaVM.wasmGC.load(buf)).exports;
}

interface Motor {
  mountId: string;
  designation: string;
  diameter: number;
  length: number;
  times: number[];
  thrusts: number[];
  masses: number[];
  cgX: number;
  delay: number;
  ignition?: string;
}

const OPTIONS = { rodLength: 1, rodAngle: 0, windAverage: 0, windStdDeviation: 0, launchAltitude: 0, timeStep: 0.05 };

function fly(engine: any, tree: unknown, motor: Motor, options: object = OPTIONS): any {
  engine.reset();
  const h = engine.buildRocket(JSON.stringify(tree));
  const m = motor;
  engine.setMotorById(h, m.mountId, m.designation, m.diameter, m.length, m.times, m.thrusts, m.masses, m.cgX, m.delay);
  if (m.ignition) engine.setMotorIgnitionById(h, m.mountId, m.ignition, 0);
  return JSON.parse(engine.simulateJson(h, JSON.stringify(options)));
}

// Fuzz case 3:219, shrunk: a motor in a bare tube behind a rail button. The flight goes NaN. The
// JVM runs without assertions and reaches OpenRocket's own NaN check. With the asserts on, WASM-GC
// throws an AssertionError and JS crashes formatting the assert's NaN message (a NaN cast to a long
// through BigInt).
const NAN_TREE = {
  name: 'Fuzzed',
  components: [
    {
      type: 'stage',
      id: 'st',
      children: [
        { type: 'nosecone', id: 'n' },
        {
          type: 'bodytube',
          id: 'b',
          children: [{ type: 'railbutton', id: 'rb', position: { method: 'absolute', offset: 0 } }],
        },
        { type: 'bodytube', id: 'm', children: [] },
      ],
    },
  ],
};
const NAN_MOTOR: Motor = {
  mountId: 'm',
  designation: 'B4',
  diameter: 0.018,
  length: 0.081,
  times: [0, 0.04, 1.18],
  thrusts: [0, 7, 0],
  masses: [0.0198, 0.0197, 0.0162],
  cgX: 0.04,
  delay: 4,
};
const JVM_NAN_ERROR =
  'BUG: Simulation resulted in not-a-number (NaN) value for params.a, please report a bug, c=(NaN,NaN,NaN)';

// Fuzz case 13:245, shrunk: a parachute out at launch, so OpenRocket estimates the coast to
// apogee in a nested flight; that one goes NaN, computeCoastTime returns null and the caller
// reads it. Desktop OpenRocket ends in a NullPointerException there; the bridge names the cause.
const COAST_TREE = {
  name: 'Fuzzed',
  components: [
    {
      type: 'stage',
      id: 'st',
      children: [
        { type: 'nosecone', id: 'n', aftRadiusAuto: true },
        {
          type: 'bodytube',
          id: 'b',
          outerRadiusAuto: true,
          children: [
            { type: 'innertube', id: 'm' },
            { type: 'parachute', id: 'c', deployEvent: 'launch' },
          ],
        },
      ],
    },
  ],
};
const COAST_MOTOR: Motor = {
  mountId: 'm',
  designation: 'E12',
  diameter: 0.024,
  length: 0.102,
  times: [0, 0.01, 0.17, 2.92],
  thrusts: [0, 31.17, 23.34, 0],
  masses: [0.0532, 0.0531, 0.0502, 0.0249],
  cgX: 0.051,
  delay: 6,
  ignition: 'burnout',
};
const JVM_COAST_ERROR =
  'Simulation failed: OpenRocket could not estimate the coast to apogee after a recovery device deployed ' +
  'before apogee (desktop OpenRocket stops here with a NullPointerException)';

const ROUND_TREE = {
  name: 'Round',
  components: [
    {
      id: 'st',
      type: 'stage',
      children: [
        { id: 'n', type: 'nosecone', shape: 'ogive', length: 0.15, aftRadius: 0.04, thickness: 0.002 },
        {
          id: 'b',
          type: 'bodytube',
          length: 0.5,
          outerRadius: 0.04,
          thickness: 0.001,
          children: [
            {
              id: 'f',
              type: 'trapezoidfinset',
              finCount: 4,
              rootChord: 0.12,
              tipChord: 0.06,
              sweep: 0.06,
              height: 0.08,
              thickness: 0.003,
            },
            {
              id: 'm',
              type: 'innertube',
              length: 0.07,
              outerRadius: 0.0095,
              thickness: 0.0005,
              motorMount: true,
              position: { method: 'bottom', offset: 0 },
            },
            { id: 'chute', type: 'parachute', diameter: 0.6, cd: 0.8 },
          ],
        },
      ],
    },
  ],
};
const ROUND_MOTOR: Motor = {
  mountId: 'm',
  designation: 'C6',
  diameter: 0.018,
  length: 0.07,
  times: [0, 0.2, 1.8],
  thrusts: [0, 14, 0],
  masses: [0.024, 0.022, 0.012],
  cgX: 0.035,
  delay: 3,
};
// Math.round on the JVM: NaN gives 0, an infinity Long.MIN_VALUE or MAX_VALUE, a tie rounds up.
const ROUND_CASES: [symbol: string, expression: string, jvm: number][] = [
  ['RN', 'round(sqrt(-1))', 0],
  ['RP', 'round(1/0)', 2 ** 63],
  ['RM', 'round(-1/0)', -(2 ** 63)],
  ['RH', 'round(-2.5)', -2],
];

// A mass component's radial direction is reduced to (-pi, pi] through MathUtil.reducePi, whose
// Math.rint rounds a tie to even. The JVM reads back pi, -pi and pi for pi, -pi and -3pi.
const RINT_CASES: [given: number, jvm: number][] = [
  [Math.PI, Math.PI],
  [-Math.PI, -Math.PI],
  [-3 * Math.PI, Math.PI],
];
const rintTree = (radialDirection: number) => ({
  name: 'r',
  components: [
    {
      type: 'stage',
      id: 's',
      children: [
        {
          type: 'bodytube',
          id: 'b',
          length: 0.3,
          outerRadius: 0.02,
          thickness: 0.001,
          children: [
            {
              type: 'masscomponent',
              id: 'mc',
              mass: 0.01,
              length: 0.02,
              radius: 0.005,
              radialPosition: 0.005,
              radialDirection,
            },
          ],
        },
      ],
    },
  ],
});

const targets: [name: string, load: () => Promise<any>][] = [
  ['JS', loadEngine],
  ['WASM-GC', loadWasm],
];

describe.each(targets)('%s engine answers as the JVM does', (_name, load) => {
  let engine: any;
  beforeAll(async () => {
    engine = await load();
  });

  it('reports OpenRocket NaN error, not an assertion or BigInt failure', () => {
    expect(fly(engine, NAN_TREE, NAN_MOTOR).error).toBe(JVM_NAN_ERROR);
  });

  it('names a failed coast estimate instead of crashing on its null result', () => {
    expect(fly(engine, COAST_TREE, COAST_MOTOR).error).toBe(JVM_COAST_ERROR);
  });

  it('rounds NaN, infinities and ties in custom expressions as Math.round does', () => {
    const result = fly(engine, ROUND_TREE, ROUND_MOTOR, {
      ...OPTIONS,
      series: 'full',
      randomSeed: 7,
      expressions: ROUND_CASES.map(([symbol, expression]) => ({ symbol, expression })),
    });
    expect(result.error).toBeUndefined();
    for (const [symbol, , jvm] of ROUND_CASES) {
      const series = result.series[`$${symbol}`] as number[];
      expect(series.length, symbol).toBeGreaterThan(0);
      expect(new Set(series), symbol).toEqual(new Set([jvm]));
    }
  });

  it('rounds a tie to even in Math.rint, as the JVM reduces an angle to (-pi, pi]', () => {
    for (const [given, jvm] of RINT_CASES) {
      engine.reset();
      const h = engine.buildRocket(JSON.stringify(rintTree(given)));
      expect(JSON.parse(engine.getComponentFields(h, 'mc')).radialDirection, String(given)).toBe(jvm);
    }
  });
});
