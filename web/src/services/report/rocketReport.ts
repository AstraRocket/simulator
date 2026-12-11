import type { MotorSpec } from '../../engine/types';
import { impulseClass } from '../motors/motorCombine';
import { motorName } from '../motors/motorName';
import { specStats } from '../motors/specStats';

// SI in, SI out.

export interface MotorStats {
  designation: string;
  manufacturer?: string;
  /** N */
  avgThrust: number;
  /** N */
  maxThrust: number;
  /** s */
  burnTime: number;
  /** N·s */
  totalImpulse: number;
  impulseClass: string;
  /** Loaded mass (kg). */
  weight: number;
  /** m */
  diameter: number;
  /** m */
  length: number;
}

export function motorStats(spec: MotorSpec): MotorStats {
  // A curve the kernel rejects has no burn or average in the report.
  const stats = specStats(spec);
  const impulse = stats.impulse;
  return {
    designation: motorName(spec),
    manufacturer: spec.manufacturer,
    avgThrust: stats.fromKernel ? stats.averageThrust : NaN,
    maxThrust: stats.maxThrust,
    burnTime: stats.burnTime ?? NaN,
    totalImpulse: impulse,
    impulseClass: impulseClass(impulse),
    weight: spec.masses?.length ? spec.masses[0]! : 0,
    diameter: spec.diameter,
    length: spec.length,
  };
}
