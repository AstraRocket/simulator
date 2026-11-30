import { describe, it, expect } from 'vitest';
import { speedOfSoundMs } from '../../../src/services/flight/isa';

// engine-java/src/java/info/openrocket/core/models/atmosphere/AtmosphericConditions.java:172-173, getMachSpeed:
// `return 165.77 + 0.606 * getTemperature();`, temperature in kelvin.
const kernelMachSpeed = (tK: number) => 165.77 + 0.606 * tK;

describe('the speed of sound', () => {
  it("is the kernel's Mach speed at sea level and in the stratosphere", () => {
    // ExtendedISAModel.java:65, STANDARD_TEMPERATURES[0] and [1].
    expect(speedOfSoundMs(288.15)).toBeCloseTo(kernelMachSpeed(288.15), 9);
    expect(speedOfSoundMs(216.65)).toBeCloseTo(kernelMachSpeed(216.65), 9);
  });
});
