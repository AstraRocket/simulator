import { describe, expect, it } from 'vitest';
import { batchBySimulating } from '../../src/engine/batch';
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
