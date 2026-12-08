// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { MotorSpec, RocketTree } from '../../../src/engine/types';
import { newFlightConfig } from '../../../src/services/flight/flightConfigs';
import { deviceDescent } from '../../../src/services/flight/recoveryFlown';
import { deviceStageIndex, stageDescent } from '../../../src/services/flight/stageDescent';
import { loadEngine } from '../../testing/kernelGeometry';
import { KERNEL_TEST_TIMEOUT_MS } from '../../testing/kernelTimeout';
import { flyTwoStage, TWO_STAGE } from '../../testing/twoStageFlight';

vi.setConfig({ testTimeout: KERNEL_TEST_TIMEOUT_MS });

// The motor flyTwoStage seats in both stages.
const C6 = {
  designation: 'C6',
  diameter: 0.018,
  length: 0.07,
  times: [0, 2],
  thrusts: [5, 0],
  masses: [0.024, 0.0132],
  cgX: 0.035,
} as unknown as MotorSpec;

describe('the no-run stage estimate', () => {
  it('weighs what each chute brought down in a flight of the same design', async () => {
    const engine = await loadEngine();
    engine.reset();
    const h = engine.buildRocket(JSON.stringify(TWO_STAGE));
    const masses = (JSON.parse(engine.getRockSimStageFigures(h)) as { stages: { mass: number }[] }).stages.map(
      (s) => s.mass,
    );
    const result = await flyTwoStage();
    const tree = TWO_STAGE as unknown as RocketTree;
    const config = newFlightConfig({ 'sustainer-mount': { spec: C6 }, 'booster-mount': { spec: C6 } });
    for (const id of ['sustainer-chute', 'booster-chute']) {
      const flown = deviceDescent(result, { id, name: '', nameShared: true });
      const estimate = stageDescent(tree, config, deviceStageIndex(tree, id)!, masses);
      expect(flown, id).not.toBeNull();
      expect(estimate?.mass, id).toBeCloseTo(flown!.mass, 4);
    }
  });
});
