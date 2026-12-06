import { describe, expect, it } from 'vitest';
import { batchBySimulating, batchChunks, mergeBatchChunks } from '../../src/engine/batch';
import type { EngineDesign } from '../../src/engine/contract';
import type { FlightResult, SimulationOptions } from '../../src/engine/types';

function design(flown: SimulationOptions[]): EngineDesign {
  return {
    simulate: (options: SimulationOptions = {}): FlightResult => {
      flown.push(options);
      if (options.windAverage === 99) throw new Error('wind too strong');
      return {
        summary: {
          maxAltitude: 100 - (options.windAverage ?? 0),
          maxVelocity: 40,
          maxAcceleration: 90,
          maxMachNumber: 0.12,
          timeToApogee: 4,
          flightTime: 30,
          groundHitVelocity: 5,
          launchRodVelocity: 12,
          deploymentVelocity: null,
          optimumDelay: 3.5,
        },
        events: [],
        series: {} as FlightResult['series'],
      };
    },
  } as unknown as EngineDesign;
}

describe('batchBySimulating', () => {
  it('flies each sample over the base options and keeps only the asked figures', () => {
    const flown: SimulationOptions[] = [];
    const out = batchBySimulating(design(flown), {
      base: { launchRodLength: 1.5, windAverage: 1 },
      samples: [{}, { windAverage: 4 }],
      metrics: ['maxAltitude', 'deploymentVelocity'],
    });
    expect(out).toEqual([
      { figures: { maxAltitude: 99, deploymentVelocity: null } },
      { figures: { maxAltitude: 96, deploymentVelocity: null } },
    ]);
    expect(flown).toEqual([
      { launchRodLength: 1.5, windAverage: 1, series: 'summary' },
      { launchRodLength: 1.5, windAverage: 4, series: 'summary' },
    ]);
  });

  it('reports a failed sample and flies the rest', () => {
    const out = batchBySimulating(design([]), {
      samples: [{ windAverage: 99 }, { windAverage: 2 }],
      metrics: ['maxAltitude'],
    });
    expect(out).toEqual([{ error: 'wind too strong' }, { figures: { maxAltitude: 98 } }]);
  });

  it('flies nothing for no samples', () => {
    const flown: SimulationOptions[] = [];
    expect(batchBySimulating(design(flown), { samples: [], metrics: ['maxAltitude'] })).toEqual([]);
    expect(flown).toEqual([]);
  });
});

describe('batchChunks', () => {
  const metrics = ['maxAltitude'] as const;

  it('deals the samples out in turn, near equal, at most one chunk per part, and merges results back in order', () => {
    const samples = Array.from({ length: 7 }, (_, i) => ({ windAverage: i }));
    const chunks = batchChunks({ base: { timeStep: 0.02 }, samples, metrics }, 3);
    const dealt = chunks.map((c) => c.samples.map((s) => s.windAverage));
    expect(dealt).toEqual([
      [0, 3, 6],
      [1, 4],
      [2, 5],
    ]);
    expect(mergeBatchChunks(dealt)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(mergeBatchChunks([])).toEqual([]);
    expect(chunks.every((c) => c.base?.timeStep === 0.02 && c.metrics === metrics)).toBe(true);
    expect(batchChunks({ samples: samples.slice(0, 2), metrics }, 8)).toHaveLength(2);
    expect(batchChunks({ samples, metrics }, 0)).toHaveLength(1);
    expect(batchChunks({ samples: [], metrics }, 4)).toEqual([]);
  });

  it("carries a sample's aeroModel to the samples after it that set none, as one design would keep it", () => {
    const chunks = batchChunks(
      {
        samples: [{}, { aeroModel: 'mmrocket' }, {}, { windAverage: 3 }, { aeroModel: 'openrocket' }, {}],
        metrics,
      },
      6,
    );
    expect(chunks.map((c) => c.samples[0]!.aeroModel)).toEqual([
      undefined,
      'mmrocket',
      'mmrocket',
      'mmrocket',
      'openrocket',
      'openrocket',
    ]);
    // The base's own setting is every sample's already.
    const based = batchChunks({ base: { aeroModel: 'mmrocket' }, samples: [{}, {}], metrics }, 2);
    expect(based.map((c) => c.samples[0])).toEqual([{}, {}]);
  });
});
