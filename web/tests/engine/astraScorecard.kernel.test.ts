// astra's validation scorecard: engine-java/validation's anchors scored on astra, read-only, the way
// engine-java/validation/score.mjs scores the OpenRocket backends, classic and the MMRocket model as flown, and gated by
// the same floors.json: the gated set must be exactly `gates` points with hash `gateHash`, and the score must not
// drop below `min`. Each fixture, cdDelta reference fixtures included, must still build to its recorded length and reference diameter, and astra's pinned
// CD, CNa and CP must agree with the fixture's recorded OpenRocket pins within 1e-3, as score.mjs requires.
//   npm run score:astra   writes the scorecards to engine-astra/validation/ (never to engine-java/)
// The checkouts are ENGINE_JAVA and ENGINE_ASTRA, or the ones beside the simulator; without engine-java it is skipped.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildAstraDesign, type AstraDesign } from '../../src/engine/astra/design';
import { loadKernel, type AstraKernel } from '../../src/engine/astra/kernel';
import type { AeroSweepOptions, RocketTree } from '../../src/engine/types';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';
import { engineAstraDir, engineJavaDir } from '../../scripts/lib/engineCheckouts.mjs';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS * 4 });

const engineJava = engineJavaDir();
const validation = engineJava && join(engineJava, 'validation');

interface Series {
  id: string;
  quantity:
    | 'cd'
    | 'cdAfterbody'
    | 'cdBase'
    | 'cdTailPressure'
    | 'cdTail'
    | 'cdDelta'
    | 'cpPctL'
    | 'cpOverL'
    | 'cnaPerRad'
    | 'cnaPerDeg';
  base?: 'included' | 'excluded';
  source: string;
  gate?: boolean;
  gateMaxMach?: number;
  gateMinMach?: number;
  tol?: number;
  relTol?: number;
  referenceFixture?: string;
  /** cdBase: the factor onto the dataset's base area. */
  baseAreaRatio?: number;
  /** [mach, value] or [mach, value, tolerance]: a point's own tolerance overrides the series'. */
  points: ([number, number] | [number, number, number])[];
}

interface Anchor {
  fixture: string;
  refAreaScale?: number;
  maxMach?: number;
  aoaDeg?: number;
  machAlt?: [number, number][];
  series: Series[];
}

interface Fixture extends RocketTree {
  name: string;
  _expect: { length: number; refDiameter: number; aero: Record<string, number> };
}

interface Floors {
  gates: number;
  gateHash: string;
  min: Record<Model, number>;
}

// Empty without an engine-java checkout, when the scorecard is skipped.
const anchors = (validation ? JSON.parse(readFileSync(join(validation, 'anchors.json'), 'utf8')) : {}) as Record<
  string,
  unknown
>;
const floors = (
  validation
    ? JSON.parse(readFileSync(join(validation, 'floors.json'), 'utf8'))
    : { gates: 0, gateHash: '', min: { classic: 0, mmrocket: 0 } }
) as Floors;

const EXPECT_MACHS = [0.5, 2.0] as const;
const EXPECT_REL_TOL = 1e-3;
const DEG_PER_RAD = 57.29577951308232;

let kernel: AstraKernel;

type Model = 'classic' | 'mmrocket';
const MODELS: Model[] = ['classic', 'mmrocket'];

const design = (tree: RocketTree, model: Model): AstraDesign => {
  const d = buildAstraDesign(tree, { kernel, lengthUnit: () => 'cm' });
  if (model === 'mmrocket') d.setAeroModel('mmrocket');
  return d;
};

function interp(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]!) return ys[0]!;
  if (x >= xs[xs.length - 1]!) return ys[ys.length - 1]!;
  let i = 1;
  while (xs[i]! < x) i++;
  const t = (x - xs[i - 1]!) / (xs[i]! - xs[i - 1]!);
  return ys[i - 1]! + t * (ys[i]! - ys[i - 1]!);
}

/** score.mjs's aeroPin: CD, CNa and CP at Mach 0.5 and 2, every model, to seven significant figures. */
function aeroPin(tree: RocketTree): Record<string, number> {
  const pin: Record<string, number> = {};
  for (const model of MODELS) {
    const s = design(tree, model).aeroSweep({
      machMin: EXPECT_MACHS[0],
      machMax: EXPECT_MACHS[1],
      machStep: EXPECT_MACHS[1] - EXPECT_MACHS[0],
      aoaDeg: 0,
    });
    EXPECT_MACHS.forEach((m, i) => {
      for (const [q, v] of [
        ['cd', s.powerOff.total[i]!],
        ['cna', s.cna[i]!],
        ['cp', s.cp[i]!],
      ] as const) {
        pin[`${model}.${q}@${m}`] = Number(v.toPrecision(7));
      }
    });
  }
  return pin;
}

interface Card {
  text: string;
  gatePass: number;
  gateTotal: number;
  gateHash: string;
  problems: string[];
}

const MODEL_NAMES: Record<Model, string> = {
  classic: 'classic Extended Barrowman',
  mmrocket: 'MMRocket model (Rogers Kbf, supersonic aero and stubby-nose floor)',
};

/** A point's tolerance, as score.mjs takes it: its own third element, else the series' relTol or tol. */
function toleranceOf(
  series: Series,
  anchor: number,
  pointTol: number | undefined,
): { tol: number; label: string } | null {
  if (pointTol != null) return { tol: pointTol, label: `point ${pointTol}` };
  if (series.relTol != null) return { tol: Math.abs(anchor) * series.relTol, label: `rel ${series.relTol}` };
  if (series.tol != null) return { tol: series.tol, label: `abs ${series.tol}` };
  return null;
}

/** score.mjs's scoring, on astra, for one model. */
function score(modelName: Model): Card {
  const out: string[] = [];
  const problems: string[] = [];
  const gatedIds: string[] = [];
  let gateTotal = 0;
  let gatePass = 0;
  // score.mjs's loadFixture: each fixture checked against its recorded build and pins once, its geometry hashed.
  const fixtures = new Map<
    string,
    { tree: Fixture; info: ReturnType<AstraDesign['staticInfo']>; geometryHash: string }
  >();
  const loadFixture = (file: string) => {
    const known = fixtures.get(file);
    if (known) return known;
    const tree = JSON.parse(readFileSync(join(validation!, 'fixtures', file), 'utf8')) as Fixture;
    const info = design(tree, 'classic').staticInfo();
    const expectations = tree._expect;
    for (const key of ['length', 'refDiameter'] as const) {
      if (!(Math.abs(info[key] - expectations[key]) <= 5e-4)) {
        problems.push(`${file} built ${key} = ${info[key]}, expected ${expectations[key]}`);
      }
    }
    for (const [key, want] of Object.entries(aeroPin(tree))) {
      const was = expectations.aero[key];
      if (!(Number.isFinite(was) && Math.abs(want - was!) <= Math.abs(was!) * EXPECT_REL_TOL)) {
        problems.push(`${file} gives ${key} = ${want}, OpenRocket recorded ${was}`);
      }
    }
    const { _expect: _, ...geometry } = tree;
    const entry = { tree, info, geometryHash: createHash('sha256').update(JSON.stringify(geometry)).digest('hex') };
    fixtures.set(file, entry);
    return entry;
  };
  out.push(`# Anchor scorecard, astra: ${MODEL_NAMES[modelName]}`);
  out.push('');
  out.push(
    'Generated by web/tests/engine/astraScorecard.kernel.test.ts (npm run score:astra) from engine-java/validation, as validation/score.mjs scores the OpenRocket backends. Quantities: cd = drag coefficient (base included/excluded per series), cdAfterbody = afterbody pressure plus base drag (nose pressure and friction excluded), cdBase = exposed body-base drag, cdTailPressure / cdTail = pressure drag of the last body component (boat tail) without / with the base, cdDelta = the fixture total CD minus a reference fixture total CD, cpPctL = CP as % of body length from nose, cpOverL = CP/length, cnaPerRad / cnaPerDeg = normal-force slope. gate=false rows are informational.',
  );
  out.push('');
  for (const [name, entry] of Object.entries(anchors)) {
    if (name.startsWith('_')) continue;
    const spec = entry as Anchor;
    const { tree, info, geometryHash } = loadFixture(spec.fixture);
    const scale = spec.refAreaScale ?? 1;
    const anchorInputs = [
      spec.fixture,
      geometryHash,
      `scale ${scale}`,
      `aoa ${spec.aoaDeg ?? 0}`,
      `alt ${JSON.stringify(spec.machAlt ?? '')}`,
      `maxMach ${spec.maxMach ?? 10}`,
    ].join('|');
    const options: AeroSweepOptions = {
      machMin: 0.05,
      machMax: spec.maxMach ?? 10,
      machStep: 0.025,
      aoaDeg: spec.aoaDeg ?? 0,
      machAlt: spec.machAlt,
    };
    const sweep = design(tree, modelName).aeroSweep(options);
    // cdAfterbody needs a nose and one afterbody: a tube adds its base alone, a transition its pressure less the nose's.
    let noseSweep: ReturnType<AstraDesign['aeroSweep']> | undefined;
    let cylindricalAfterbody = false;
    if (spec.series.some((series) => series.quantity === 'cdAfterbody')) {
      const [nose, afterbody] = tree.components as { type: string; children?: unknown[] }[];
      if (
        tree.components.length !== 2 ||
        nose?.type !== 'nosecone' ||
        !['transition', 'bodytube'].includes(afterbody?.type ?? '') ||
        (tree.components as { children?: unknown[] }[]).some((c) => c.children?.length)
      ) {
        problems.push(`${name}: cdAfterbody needs a fixture of a nose and one afterbody only`);
        continue;
      }
      cylindricalAfterbody = afterbody!.type === 'bodytube';
      if (!cylindricalAfterbody) {
        const { _expect: _, ...bare } = tree;
        noseSweep = design({ ...bare, components: [nose] } as RocketTree, modelName).aeroSweep(options);
      }
    }
    // cdTailPressure and cdTail: the last component's pressure drag (a boat tail), the fixture's less the same
    // fixture's without it, plus the base for cdTail. They and cdBase are swept at the exact Mach, as score.mjs does.
    const components = tree.components as { type: string }[];
    if (
      spec.series.some((series) => series.quantity === 'cdTailPressure' || series.quantity === 'cdTail') &&
      (components.length < 2 || components[components.length - 1]!.type !== 'transition')
    ) {
      problems.push(`${name}: cdTail needs a fixture ending in a transition`);
      continue;
    }
    const exactAt = (of: RocketTree, mach: number) =>
      design(of, modelName).aeroSweep({ ...options, machMin: mach, machMax: mach }).powerOff;
    // cdDelta: this fixture's total CD minus its reference fixture's, both under the same model and conditions.
    const referenceSweeps = new Map<string, ReturnType<AstraDesign['aeroSweep']>>();
    for (const series of spec.series) {
      if (series.quantity !== 'cdDelta' || !series.referenceFixture || referenceSweeps.has(series.referenceFixture))
        continue;
      referenceSweeps.set(
        series.referenceFixture,
        design(loadFixture(series.referenceFixture).tree, modelName).aeroSweep(options),
      );
    }
    out.push(`## ${name}: ${tree.name}`);
    out.push('');
    out.push(
      `Length ${info.length.toFixed(4)} m, kernel ref diameter ${info.refDiameter.toFixed(4)} m, dataset ref-area scale x${scale}.`,
    );
    out.push('');
    const model = (series: Series, mach: number): number => {
      switch (series.quantity) {
        case 'cdAfterbody': {
          const base = interp(sweep.machs, sweep.powerOff.base, mach);
          if (cylindricalAfterbody) return base * scale;
          const pressure = interp(sweep.machs, sweep.powerOff.pressure, mach);
          const nosePressure = interp(noseSweep!.machs, noseSweep!.powerOff.pressure, mach);
          return (pressure - nosePressure + base) * scale;
        }
        case 'cdBase':
          return exactAt(tree, mach).base[0]! * (series.baseAreaRatio ?? 1) * scale;
        case 'cdTailPressure':
        case 'cdTail': {
          const { _expect: _, ...bare } = tree;
          const withoutTail = { ...bare, components: tree.components.slice(0, -1) } as RocketTree;
          const full = exactAt(tree, mach);
          const tail = full.pressure[0]! - exactAt(withoutTail, mach).pressure[0]!;
          return (series.quantity === 'cdTail' ? tail + full.base[0]! : tail) * scale;
        }
        case 'cdDelta': {
          const ref = referenceSweeps.get(series.referenceFixture!)!;
          return (
            (interp(sweep.machs, sweep.powerOff.total, mach) - interp(ref.machs, ref.powerOff.total, mach)) * scale
          );
        }
        case 'cd': {
          let cd = interp(sweep.machs, sweep.powerOff.total, mach);
          if (series.base === 'excluded') cd -= interp(sweep.machs, sweep.powerOff.base, mach);
          return cd * scale;
        }
        case 'cpPctL':
          return (interp(sweep.machs, sweep.cp, mach) / info.length) * 100;
        case 'cpOverL':
          return interp(sweep.machs, sweep.cp, mach) / info.length;
        case 'cnaPerRad':
          return interp(sweep.machs, sweep.cna, mach) * scale;
        case 'cnaPerDeg':
          return (interp(sweep.machs, sweep.cna, mach) * scale) / DEG_PER_RAD;
      }
    };
    for (const series of spec.series) {
      if (series.quantity === 'cdDelta' && !series.referenceFixture) {
        problems.push(`${name}/${series.id}: cdDelta needs referenceFixture`);
        continue;
      }
      const reference = series.referenceFixture
        ? `${series.referenceFixture} ${loadFixture(series.referenceFixture).geometryHash}`
        : '';
      out.push(`### ${series.id} (${series.quantity}${series.base ? `, base ${series.base}` : ''})`);
      out.push('');
      out.push(`_${series.source}_`);
      out.push('');
      out.push('| Mach | anchor | model | delta | tol | result |');
      out.push('|---|---|---|---|---|---|');
      for (const [mach, anchor, pointTol] of series.points) {
        const tolerance = toleranceOf(series, anchor, pointTol);
        if (!tolerance) {
          problems.push(`${name}/${series.id} M${mach} has no tolerance`);
          continue;
        }
        const tol = tolerance.tol;
        const m = model(series, mach);
        const delta = m - anchor;
        const inTol = Math.abs(delta) <= tol;
        const gated =
          series.gate === true &&
          (series.gateMaxMach == null || mach <= series.gateMaxMach) &&
          (series.gateMinMach == null || mach >= series.gateMinMach);
        if (gated) {
          gateTotal++;
          if (inTol) gatePass++;
          gatedIds.push(
            [
              name,
              series.id,
              series.quantity,
              series.base ?? '',
              mach,
              anchor,
              tolerance.label,
              reference,
              anchorInputs,
            ].join('|'),
          );
        }
        const result = gated ? (inTol ? 'PASS' : '**FAIL**') : inTol ? 'ok (info)' : 'off (info)';
        out.push(
          `| ${mach} | ${anchor} | ${m.toFixed(4)} | ${delta >= 0 ? '+' : ''}${delta.toFixed(4)} | ±${tol.toFixed(4)} | ${result} |`,
        );
      }
      out.push('');
    }
  }
  out.push('## Summary');
  out.push('');
  const pct = gateTotal ? `${((100 * gatePass) / gateTotal).toFixed(1)}%` : 'n/a';
  out.push(`**Gate points: ${gatePass}/${gateTotal} within tolerance** (${pct}). Informational rows excluded.`);
  out.push('');
  const gateHash = createHash('sha256').update(gatedIds.sort().join('\n')).digest('hex');
  out.push(`Gated set: sha256 ${gateHash}`);
  out.push('');
  return { text: out.join('\n'), gatePass, gateTotal, gateHash, problems };
}

beforeAll(async () => {
  kernel = await loadKernel(astraKernelBytes());
});

describe.skipIf(!validation).each(MODELS)('astra validation scorecard, %s', (model) => {
  it('builds every fixture as recorded, matches its pins, and holds the floors', () => {
    const card = score(model);
    if (process.env.ASTRA_SCORE_WRITE === '1') {
      const engineAstra = engineAstraDir();
      if (!engineAstra) throw new Error('Writing the scorecards needs an engine-astra checkout: set ENGINE_ASTRA.');
      const outDir = join(engineAstra, 'validation');
      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, `scorecard-${model}.md`), `${card.text}\n`);
    }
    // The measured score, for the record.
    console.info(`astra ${model}: ${card.gatePass}/${card.gateTotal} gate points (floor ${floors.min[model]})`);
    expect(card.problems).toEqual([]);
    expect(card.gateTotal).toBe(floors.gates);
    expect(card.gateHash).toBe(floors.gateHash);
    expect(card.gatePass).toBeGreaterThanOrEqual(floors.min[model]);
  });
});
