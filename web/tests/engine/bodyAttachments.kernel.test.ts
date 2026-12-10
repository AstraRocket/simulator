// mmrocket-sim's fairing and drag bump (`protuberance`): lowered to the carriers mmrocket-sim flies
// (engine-astra/kernel/src/front/attachments.rs), flown with their drag on astra (CD_BODY_* overrides), built as mass alone (a fairing)
// or not at all (a protuberance) on OpenRocket.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadKernel, type AstraKernel } from '../../src/engine/vendor/astra/kernel';
import { astraHelpers } from '../../src/engine/vendor/astra/design';
import { __setAstraKernelForTests, astraBackend } from '../../src/engine/backends/astra';
import { OpenRocketDesign, __setEngineForTests } from '../../src/engine/backends/openrocket/openRocketEngine';
import { withoutProtuberances } from '../../src/engine/protuberances';
import type { ComponentNode, RocketTree } from '../../src/engine/types';
import type { Scenario } from '../contract/scenario';
import { KERNEL_TEST_TIMEOUT_MS } from '../testing/kernelTimeout';
import { astraKernelBytes } from '../testing/astraKernel';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

const scenarioDir = fileURLToPath(new URL('../contract/scenarios/', import.meta.url));
const SIMPLE = JSON.parse(readFileSync(join(scenarioDir, 'dual-parachute-deployment.json'), 'utf8')) as Scenario;
const TUBE = '4e4dafc4-7444-4dd7-a555-6d5efad56f50';
const R = 0.028321;

let kernel: AstraKernel;
const withAttachmentCarriers = (tree: RocketTree): RocketTree => astraHelpers.attachmentCarriers(kernel, tree);
const surfaceBumpFrontalArea = (r: number, w: number, h: number): number =>
  astraHelpers.surfaceBumpFrontalArea(kernel, r, w, h);

beforeAll(async () => {
  kernel = await loadKernel(astraKernelBytes());
  __setAstraKernelForTests(kernel);
  __setEngineForTests(await import('../../src/engine/vendor/openrocket-engine.mjs'));
});

/** The scenario's tree with a part added to its aft body tube. */
function withPart(part: ComponentNode): RocketTree {
  const add = (nodes: ComponentNode[]): ComponentNode[] =>
    nodes.map((n) =>
      n.id === TUBE
        ? { ...n, children: [...(n.children ?? []), part] }
        : n.children
          ? { ...n, children: add(n.children) }
          : n,
    );
  return { ...SIMPLE.tree, components: add(SIMPLE.tree.components) };
}

const find = (tree: RocketTree, id: string): ComponentNode | undefined => {
  const walk = (nodes: ComponentNode[]): ComponentNode | undefined => {
    for (const n of nodes) {
      if (n.id === id) return n;
      const hit = walk(n.children ?? []);
      if (hit) return hit;
    }
    return undefined;
  };
  return walk(tree.components);
};

const FAIRING: ComponentNode = {
  type: 'fairing',
  id: 'fairing',
  name: 'Fairing',
  length: 0.08,
  width: 0.025,
  height: 0.02,
  fairingForeShape: 'streamlined',
  fairingAftShape: 'box',
  mass: 0.03,
  angleOffset: 0,
};
const BUMP: ComponentNode = {
  type: 'protuberance',
  id: 'bump',
  name: 'Raceway',
  width: 0.02,
  height: 0.01,
  length: 0.06,
};

describe('the carriers mmrocket-sim flies', () => {
  it('lowers a fairing to a one-fin strake carrying its scaled drag and its mass', () => {
    const c = find(withAttachmentCarriers(withPart(FAIRING)), 'fairing')!;
    const aRef = Math.PI * R * R;
    const area = surfaceBumpFrontalArea(R, 0.025, 0.02);
    expect(c).toMatchObject({
      type: 'freeformfinset',
      finCount: 1,
      thickness: 0.025,
      points: [
        [0, 0],
        [0.024, 0.02],
        [0.08, 0.02],
        [0.08, 0],
      ],
      overrideMass: 0.03,
      cdBodyMode: 'scaled',
      cdReferenceRadius: R,
    });
    expect(c['overrideCD']).toBeCloseTo((((0.25 + 1.05) / 2) * area) / aRef, 12);
    // The crescent under a flat-bottomed fairing adds to its W×H face.
    expect(area).toBeGreaterThan(0.025 * 0.02);
  });

  it('lowers a drag bump to a rail button that guides nothing, its drag by class', () => {
    const aRef = Math.PI * R * R;
    const lowered = (extra: object) => find(withAttachmentCarriers(withPart({ ...BUMP, ...extra })), 'bump')!;
    expect(lowered({})).toMatchObject({
      type: 'railbutton',
      launchGuide: false,
      cdBodyMode: 'ratio',
      cdBodyIncludesBase: true,
    });
    expect(lowered({})['cdBodyRatio']).toBeCloseTo((0.02 * 0.01) / aRef, 15);
    expect(lowered({ dragClass: 'streamlined' })['cdBodyIncludesBase']).toBe(false);
    const plate = lowered({ dragClass: 'plate', plateAngle: Math.PI / 2, count: 2 });
    expect(plate['cdBodyMode']).toBeUndefined();
    expect(plate['overrideCD']).toBeCloseTo((1.17 * 0.02 * 0.01 * 2) / aRef, 12);
    expect(lowered({ cdFrontal: 0.4 })['overrideCD']).toBeCloseTo((0.4 * 0.02 * 0.01) / aRef, 12);
  });

  it('leaves a tree with neither part as it is, and takes protuberances out for OpenRocket', () => {
    expect(withAttachmentCarriers(SIMPLE.tree)).toEqual(SIMPLE.tree);
    expect(find(withoutProtuberances(withPart(BUMP)), 'bump')).toBeUndefined();
  });
});

const fresh = (tree: RocketTree) => {
  const d = astraBackend.build(tree);
  for (const m of SIMPLE.setup.motors) d.setMotorById(m.mountId, m.motor);
  return d;
};
const totalCd = (tree: RocketTree, mach: number) =>
  fresh(tree).aeroSweep({ machMin: mach, machMax: mach, machStep: 0.1 }).powerOff.total[0]!;

describe('on astra', () => {
  it("adds a fairing's drag: its override at Mach 0.3, following the airframe's drag at other speeds", () => {
    const plain = totalCd(SIMPLE.tree, 0.3);
    const faired = withPart(FAIRING);
    const carrier = find(withAttachmentCarriers(faired), 'fairing')!;
    expect(totalCd(faired, 0.3) - plain).toBeCloseTo(carrier['overrideCD'] as number, 9);
    // Supersonic the airframe's drag, and the fairing's with it, is not what it was at Mach 0.3.
    const fast = totalCd(faired, 2) - totalCd(SIMPLE.tree, 2);
    expect(fast).toBeGreaterThan(0);
    expect(Math.abs(fast - (carrier['overrideCD'] as number))).toBeGreaterThan(1e-4);
  });

  it("adds a drag bump's drag, and flies lower for it", () => {
    expect(totalCd(withPart(BUMP), 0.3)).toBeGreaterThan(totalCd(SIMPLE.tree, 0.3));
    const apogee = (tree: RocketTree) =>
      fresh(tree).simulate({ ...SIMPLE.flight, series: 'summary' }).summary.maxAltitude!;
    expect(apogee(withPart({ ...BUMP, width: 0.05, height: 0.03 }))).toBeLessThan(apogee(SIMPLE.tree));
  });
});

describe('on OpenRocket', () => {
  it('builds a design with a drag bump, which it does not fly', () => {
    const plain = OpenRocketDesign.buildTree(SIMPLE.tree).staticInfo();
    const bumped = OpenRocketDesign.buildTree(withPart({ ...BUMP, mass: 0.1 })).staticInfo();
    expect(bumped.mass).toBe(plain.mass);
  });
});
