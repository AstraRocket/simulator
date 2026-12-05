// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import type { ComponentNode, RocketTree } from '../../src/engine/types';
import { buildRocketTree } from '../../src/engine/api';
import { saveBlob } from '../../src/services/files/saveFile';
import { useWorkspaceStore, selectConfig, workspaceSnapshot } from '../../src/state/store';
import { computeStaticInfo } from '../../src/services/design/buildRocket';
import { IN, LB } from '../../src/services/files/rasaero/units';
import i18n from '../../src/i18n';
import { fmtList } from '../../src/i18n/format';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { loadEngine } from '../testing/kernelGeometry';

vi.mock('../../src/services/files/saveFile', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/services/files/saveFile')>();
  const saveBlob = vi.fn(async (_blob: Blob, _name: string) => true);
  const saveText = (text: string, name: string, mime?: string) => saveBlob(new Blob([text], { type: mime }), name);
  return { ...real, saveBlob, saveText };
});

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
});

// RockSim, RASAero and the Onshape JSON have no ignored flag, so the file describes the rocket the app weighs: the one without them.

const s = () => useWorkspaceStore.getState();

const tube = (id: string, length: number, children?: ComponentNode[]): ComponentNode => ({
  type: 'bodytube',
  id,
  name: id,
  length,
  outerRadius: 0.03,
  thickness: 0.001,
  ...(children ? { children } : {}),
});

const fins = (id: string, ignored = false): ComponentNode => ({
  type: 'trapezoidfinset',
  id,
  name: id,
  finCount: 3,
  rootChord: 0.08,
  tipChord: 0.04,
  height: 0.05,
  sweep: 0.02,
  thickness: 0.003,
  ...(ignored ? { ignored: true } : {}),
});

const nose: ComponentNode = {
  type: 'nosecone',
  id: 'nose',
  name: 'nose',
  length: 0.2,
  aftRadius: 0.03,
  thickness: 0.002,
};

const ballast: ComponentNode = { type: 'masscomponent', id: 'ballast', name: 'Ballast', mass: 0.1, ignored: true };
const lug: ComponentNode = {
  type: 'launchlug',
  id: 'lug',
  name: 'Lug',
  length: 0.05,
  outerRadius: 0.003,
  thickness: 0.0005,
  ignored: true,
};

const savedText = async (): Promise<string> => {
  const calls = vi.mocked(saveBlob).mock.calls;
  return calls[calls.length - 1]![0].text();
};

/** Loads `tree` into the store and builds it, as the app does before a save. */
function load(tree: RocketTree): void {
  s().hydrate({ ...workspaceSnapshot(s()), tree });
  const built = computeStaticInfo(s().tree, selectConfig(s()));
  if ('error' in built) throw new Error(JSON.stringify(built.error));
  s().applyBuild(built.info, built.rocket);
  useWorkspaceStore.setState({ err: null });
}

const cell = (xml: string, tag: string): number => {
  const m = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml);
  if (!m) throw new Error(`no <${tag}>`);
  return Number(m[1]);
};

beforeEach(() => {
  s().resetWorkspace();
  vi.mocked(saveBlob).mockClear();
});

describe('.rkt with ignored parts', () => {
  const sustainer = (kids: ComponentNode[]): ComponentNode => ({
    type: 'stage',
    id: 'sustainer',
    name: 'Sustainer',
    children: [nose, tube('upper', 0.6, kids)],
  });
  const booster = (kids: ComponentNode[]): ComponentNode => ({
    type: 'stage',
    id: 'booster',
    name: 'Booster',
    overrideMass: 0.3,
    overrideSubcomponentsMass: true,
    overrideCGX: 0.15,
    overrideSubcomponentsCG: true,
    children: [tube('lower', 0.4, [fins('fins')]), ...kids],
  });
  const plain: RocketTree = { name: 'R', components: [sustainer([]), booster([])] };
  const design: RocketTree = {
    name: 'R',
    components: [
      sustainer([ballast, fins('Canards', true)]),
      booster([{ ...tube('Extension', 0.2, [fins('Extension fins')]), ignored: true }]),
    ],
  };

  it('writes the rocket without them, with the stage weights of that rocket, and says so', async () => {
    // Read before the store builds: each build frees the one before it.
    const top = buildRocketTree({ ...plain, components: plain.components.slice(0, 1) }).staticInfo();

    load(plain);
    await s().saveRkt();
    const plainXml = await savedText();

    load(design);
    await s().saveRkt();
    const xml = await savedText();

    expect(xml).toBe(plainXml);
    for (const name of ['Ballast', 'Canards', 'Extension', 'Extension fins']) {
      expect(xml).not.toContain(`<Name>${name}</Name>`);
    }
    expect(cell(xml, 'Stage3Mass')).toBeCloseTo(top.massEmpty * 1000, 3);
    expect(cell(xml, 'Stage3CG')).toBeCloseTo(top.cgEmpty * 1000, 3);
    for (const name of ['Ballast', 'Canards', 'Extension']) {
      expect(s().err).toContain(i18n.t('errors.rktSkip.ignored', { name }));
    }
    expect(s().err).not.toContain('Extension fins');
  });
});

describe('RASAero with ignored parts', () => {
  const stage = (kids: ComponentNode[], tail: ComponentNode[]): ComponentNode => ({
    type: 'stage',
    id: 'st',
    name: 'Stage',
    children: [nose, tube('body', 0.5, [fins('fins'), ...kids]), ...tail],
  });
  const plain: RocketTree = { name: 'R', components: [stage([], [])] };
  const design: RocketTree = {
    name: 'R',
    components: [stage([lug, ballast], [{ ...tube('Tail', 0.2, [fins('Tail fins')]), ignored: true }])],
  };

  it('writes the rocket without them, with the launch weight and CG of that rocket, and says so', async () => {
    const want = buildRocketTree(plain).staticInfo();

    load(plain);
    await s().saveRasaero();
    const plainXml = await savedText();

    load(design);
    await s().saveRasaero();
    const xml = await savedText();

    expect(xml).toBe(plainXml);
    expect(xml.match(/<BodyTube>/g)).toHaveLength(1);
    expect(cell(xml, 'LaunchLugDiameter')).toBe(0);
    expect(cell(xml, 'SustainerLaunchWt')).toBeCloseTo(want.mass * LB, 3);
    expect(cell(xml, 'SustainerCG')).toBeCloseTo(want.cg * IN, 3);
    for (const name of ['Lug', 'Ballast', 'Tail']) {
      expect(s().err).toContain(i18n.t('errors.exportRasaeroIgnored', { name }));
    }
    expect(s().err).not.toContain('Tail fins');
  });
});

interface JsonPart {
  name: string;
  mass?: number;
  children: JsonPart[];
}

const jsonParts = (parts: JsonPart[]): JsonPart[] => parts.flatMap((p) => [p, ...jsonParts(p.children)]);

describe('Onshape JSON with ignored parts', () => {
  const stage = (kids: ComponentNode[], tail: ComponentNode[]): ComponentNode => ({
    type: 'stage',
    id: 'st',
    name: 'Stage',
    children: [nose, tube('body', 0.5, [fins('fins'), ...kids]), ...tail],
  });
  const plain: RocketTree = { name: 'R', components: [stage([], [])] };
  const design: RocketTree = {
    name: 'R',
    components: [stage([lug, ballast], [{ ...tube('Tail', 0.2, [fins('Tail fins')]), ignored: true }])],
  };

  it('writes the rocket without them, with the part masses and CP of that rocket, and says so', async () => {
    const want = buildRocketTree(plain).staticInfo();

    load(plain);
    await s().exportJson();
    const plainJson = await savedText();

    load(design);
    await s().exportJson();
    const json = await savedText();

    expect(json).toBe(plainJson);
    const rocket = (JSON.parse(json) as { rocket: { components: JsonPart[]; centerOfPressure: number } }).rocket;
    const parts = jsonParts(rocket.components);
    for (const name of ['Lug', 'Ballast', 'Tail', 'Tail fins']) {
      expect(parts.map((p) => p.name)).not.toContain(name);
    }
    expect(parts.filter((p) => p.name !== 'Stage').every((p) => typeof p.mass === 'number')).toBe(true);
    expect(rocket.centerOfPressure).toBeCloseTo(want.cp, 9);
    expect(s().err).toBe(i18n.t('errors.exportJsonIgnored', { parts: fmtList(['Lug', 'Ballast', 'Tail']) }));
  });
});
