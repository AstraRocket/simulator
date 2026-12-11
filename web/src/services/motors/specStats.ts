import { engine } from '../../engine/backend';
import type { MotorSpec } from '../../engine/types';
import { curveStats, specSamples } from './motorMath';

/** A seated motor's figures: the kernel's (desktop ThrustCurveMotor.computeStatistics), the curve's own until then. */
export interface SpecStats {
  /** N·s */
  impulse: number;
  /** N */
  maxThrust: number;
  /** N; the kernel's, between the 5%-of-peak crossings. The curve's own average until the kernel answers. */
  averageThrust: number;
  /** s; null until the kernel answers, since the curve's own end is not desktop's burn time. */
  burnTime: number | null;
  /** False while the figures are the curve's own: the engine is not loaded, or rejected the curve. */
  fromKernel: boolean;
}

// Only the kernel's answers are kept: the curve's own stand in until the engine loads, then give way.
const kept = new WeakMap<MotorSpec, SpecStats>();

/** The one place a seated motor's impulse and thrust figures come from, so every view agrees. */
export function specStats(spec: MotorSpec): SpecStats {
  const hit = kept.get(spec);
  if (hit) return hit;
  const curve = specSamples(spec);
  const kernel = engine().motorStatistics(curve);
  if (kernel) {
    const out: SpecStats = {
      impulse: kernel.totalImpulse,
      maxThrust: kernel.maxThrust,
      averageThrust: kernel.averageThrust,
      burnTime: kernel.burnTime,
      fromKernel: true,
    };
    kept.set(spec, out);
    return out;
  }
  const own = curveStats(curve);
  return { impulse: own.impulse, maxThrust: own.max, averageThrust: own.avg, burnTime: null, fromKernel: false };
}
