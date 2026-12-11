import { describe, it, expect, vi, beforeEach } from 'vitest';

const statsMock = vi.hoisted(() => vi.fn());
vi.mock('../../../src/engine/backend', async (orig) => ({
  ...(await orig<typeof import('../../../src/engine/backend')>()),
  engine: () => ({ motorStatistics: statsMock }),
}));

import { specStats } from '../../../src/services/motors/specStats';
import type { MotorSpec } from '../../../src/engine/types';

// A 1 s, 10 N flat burn: 10 N·s by the trapezoid.
const spec = (): MotorSpec =>
  ({
    designation: 'T10',
    manufacturer: 'Test',
    diameter: 0.018,
    length: 0.07,
    delays: [],
    ejectionDelay: 3,
    times: [0, 1],
    thrusts: [10, 10],
    masses: [0.02, 0.01],
  }) as unknown as MotorSpec;

describe("a seated motor's figures", () => {
  beforeEach(() => statsMock.mockReset());

  it("are the kernel's once it answers, and are kept for that motor", () => {
    statsMock.mockReturnValue({ totalImpulse: 9.5, maxThrust: 11, averageThrust: 9.6, burnTime: 0.98 });
    const m = spec();
    expect(specStats(m)).toEqual({
      impulse: 9.5,
      maxThrust: 11,
      averageThrust: 9.6,
      burnTime: 0.98,
      fromKernel: true,
    });
    specStats(m);
    expect(statsMock).toHaveBeenCalledOnce();
  });

  it("are the curve's own until the kernel answers, with no burn time, then give way", () => {
    statsMock.mockReturnValue(null);
    const m = spec();
    const own = specStats(m);
    expect(own.fromKernel).toBe(false);
    expect(own.burnTime).toBeNull();
    expect(own.maxThrust).toBe(10);
    statsMock.mockReturnValue({ totalImpulse: 9.5, maxThrust: 11, averageThrust: 9.6, burnTime: 0.98 });
    expect(specStats(m).impulse).toBe(9.5);
  });
});
