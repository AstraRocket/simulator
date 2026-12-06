import { beforeAll, describe, expect, it, vi } from 'vitest';
import { __setEngineForTests, setKernelRogersKbf } from '../../../src/engine/backends/openrocket/openRocketEngine';
import type { RocketTree, StaticInfo } from '../../../src/engine/types';
import { C6 } from '../../../src/engine/api';
import { freshWorkspace } from '../../../src/state/workspaceSelectors';
import { findMounts } from '../../../src/tree/findParts';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { buildConfiguredRocket, computeStaticInfo } from '../../../src/services/design/buildRocket';
import { evaluateOptPoint } from '../../../src/services/flight/optimizer/optPoint';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS, hookTimeout: KERNEL_TEST_TIMEOUT_MS });

beforeAll(async () => {
  __setEngineForTests(await loadEngine());
});

const { tree } = freshWorkspace();
const config = newFlightConfig(Object.fromEntries(findMounts(tree).map((m) => [m.id as string, { spec: C6 }])));
const options = { launchRodLength: 1, randomSeed: 7, series: 'summary' as const };

describe('one optimizer point, through the kernel', () => {
  it('reads the stability the design panel shows and flies the figures the goals need', () => {
    const p = evaluateOptPoint({ tree, config, options, limits: null, fly: true });
    const info = buildConfiguredRocket(tree, config).staticInfo();
    expect(p.static.calibers).toBe(info.stabilityCalibers);
    expect(p.static.cp - p.static.cg).toBeCloseTo(info.cp - info.cg, 9);
    expect(p.figures?.apogee).toBeGreaterThan(0);
    expect(p.figures?.flightTime).toBeGreaterThan(0);
    expect(p.figures?.landingDistance).toBeGreaterThanOrEqual(0);
  });

  it("reads the stability the design panel shows with the base drag hack on, on the run's model whatever the worker's default", () => {
    // Elliptical fins: Kbf adds body carryover there, so a stray kernel default would move the CP.
    const hacked = {
      baseDragHack: true,
      components: [
        {
          id: 'stage1',
          type: 'stage',
          children: [
            { id: 'nose', type: 'nosecone', length: 0.1, aftRadius: 0.013, thickness: 0.001, shape: 'ogive' },
            {
              id: 'tube',
              type: 'bodytube',
              length: 0.4,
              outerRadius: 0.013,
              thickness: 0.0005,
              motorMount: true,
              children: [
                { id: 'fins', type: 'ellipticalfinset', finCount: 3, rootChord: 0.06, height: 0.05, thickness: 0.003 },
              ],
            },
          ],
        },
      ],
    } as unknown as RocketTree;
    const cfg = newFlightConfig({ tube: { spec: C6 } });
    // The design panel's own path: OpenRocket's model, then a static build's readout.
    const res = computeStaticInfo(hacked, cfg);
    if ('error' in res) throw new Error(JSON.stringify(res.error));
    const shown: StaticInfo = res.info;
    // A worker whose kernel default differs: the run's model, from the options, wins.
    setKernelRogersKbf(true);
    let p: ReturnType<typeof evaluateOptPoint>;
    try {
      p = evaluateOptPoint({
        tree: hacked,
        config: cfg,
        options: { ...options, aeroModel: 'openrocket' },
        limits: null,
        fly: false,
      });
    } finally {
      setKernelRogersKbf(false);
    }
    expect(p.static.cp).toBe(shown.cp);
    expect(p.static.cg).toBe(shown.cg);
    expect(p.static.calibers).toBe(shown.stabilityCalibers);
  });

  it('flies the design without the base drag hack cone, as a plain flight does', () => {
    const hacked = { ...tree, baseDragHack: true };
    const p = evaluateOptPoint({ tree: hacked, config, options, limits: null, fly: true });
    const flown = buildConfiguredRocket(hacked, config, 'flight').simulate(options);
    expect(p.figures?.apogee).toBe(flown.summary.maxAltitude);
  });

  it('flies nothing outside the stability limits', () => {
    const p = evaluateOptPoint({ tree, config, options, limits: { min: 99, max: null, unit: 'calibers' }, fly: true });
    expect(p.distance).toBeGreaterThan(0);
    expect(p.figures).toBeNull();
  });
});
