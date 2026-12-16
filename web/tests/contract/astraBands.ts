// astra's bands against OpenRocket (docs/ENGINE.md, "Comparisons"), shared by the contract suite and the compare run
// (tests/engine/astraCompareRun.kernel.test.ts), so both hold astra to the same agreement.
import type { Bands } from '../../src/engine/compareResults';
import type { ScenarioResult, SectionName } from './scenario';

/**
 * astra runs alone, with no other engine behind it, on the reads it implements; the rest are not run for it. The
 * bands are the agreement the port is held to: the same arithmetic in the same order, to rounding. Its mass rows are
 * keyed by the app's ids, not the kernel's UUIDs, so keys are left out of its comparison.
 */
// worstThetaDeg is left out: for three or more fins the CP is flat in roll angle, so the worst angle is a choice among
// values an ulp apart, and libm's sine rounds differently from Java's (astraAero.kernel.test.ts checks the CP
// it gives instead).
export const ASTRA_SECTIONS: readonly SectionName[] = [
  'static',
  'masses',
  'parts',
  'stages',
  'sweep',
  'flight',
  'batch',
];

/**
 * astra's flights against desktop OpenRocket's, the same bands for every flight. Each is set just above the largest
 * difference measured from desktop over the contract's 16 scenarios, their flight options and the compare run's
 * flights, given in its comment (engine-astra/DIVERGENCE.md says why the few flights that reach them do; the rest agree
 * to about 1e-11). Steps are the scenarios' 0.05 s. tests/engine/astraFlight.kernel.test.ts compares every channel.
 */
export const ASTRA_FLIGHT_BANDS: Bands = [
  // Detected events land within a step of OpenRocket's, and an event after an apogee a step apart moves with the rest
  // of the flight, as the flight time does. simulation-extensions: 0.304 s at 163 s, 1.9e-3.
  ['flight.events.*.time', { abs: 0.04, rel: 2e-3 }],
  // three-stage-low-power-rocket: 0.026 s.
  ['flight.branches.*.events.*.time', { abs: 0.04, rel: 6e-4 }],
  // three-stage-low-power-rocket: 2.3e-4, 7.0e-4, 7.0e-4.
  ['flight.summary.maxAltitude', { rel: 2.5e-4 }],
  ['flight.summary.maxVelocity', { rel: 7.5e-4 }],
  ['flight.summary.maxMachNumber', { rel: 7.5e-4 }],
  // two-stage-high-power-rocket with a drag table: 7.1e-11.
  ['flight.summary.maxAcceleration', { rel: 8e-11 }],
  // simulation-extensions: 1.9e-3, 1.8e-8.
  ['flight.summary.flightTime', { rel: 2e-3 }],
  ['flight.summary.groundHitVelocity', { rel: 2e-8 }],
  // three-stage-low-power-rocket: 5.5e-4.
  ['flight.summary.deploymentVelocity', { rel: 6e-4 }],
  ['flight.summary.launchRodVelocity', { rel: 2e-16 }],
  // The rail exit probe's rod: the crossing agrees to the last bit, and the guide offset added to it (the airframe's
  // aft end less the guide's station) can differ in its last bit. Measured: none.
  ['flight.summary.railLengthNeeded', { rel: 2e-16 }],
  // 0.015 s (three-stage-low-power-rocket) and 0.038 s (simulation-extensions).
  ['flight.summary.timeToApogee', { abs: 0.04 }],
  ['flight.summary.optimumDelay', { abs: 0.04 }],
  // Each channel sampled at 25 times spread over the flight, so the samples move with the flight's length (0.304 s for
  // simulation-extensions) by the channel's rate over that time: 4.7 m of altitude, 0.37 m/s, 0.11 m/s², 0.69 N of
  // drag, 1.8 N of thrust, 1.5e-3 kg, 8.9e-5 m of CG and 1.1e-3 of Mach. The attitude reads the angle of attack: 0.125
  // calibers and 0.0175 m of CP (simulation-scripting), 1.06e-3 rad.
  ['flight.samples.time', { rel: 2e-3 }],
  ['flight.samples.altitude', { abs: 5, rel: 6e-3 }],
  ['flight.samples.velocity', { abs: 0.4, rel: 6e-3 }],
  ['flight.samples.acceleration', { abs: 0.11, rel: 6e-3 }],
  ['flight.samples.drag', { abs: 0.7, rel: 1.1e-2 }],
  ['flight.samples.thrust', { abs: 1.8, rel: 3e-3 }],
  ['flight.samples.mass', { abs: 1.5e-3, rel: 5e-5 }],
  ['flight.samples.cgLocation', { abs: 9e-5, rel: 2e-5 }],
  ['flight.samples.mach', { abs: 1.1e-3, rel: 6e-3 }],
  ['flight.samples.stability', { abs: 0.13, rel: 6e-2 }],
  ['flight.samples.cpLocation', { abs: 0.018, rel: 7e-3 }],
  ['flight.samples.aoa', { abs: 1.1e-3 }],
];

/**
 * astra's runBatch against OpenRocket's batchBySimulating. Each sample is astra's single flight to the bit
 * (astraBatch.kernel.test.ts). The samples fly winds of 0, 4 and 8 m/s, the last off a tilted rod, harder than the
 * flights above, so three figures go further than theirs. Each band is just above the largest difference measured from
 * desktop over the 16 scenarios and the compare run's batches, given in its comment.
 */
const ASTRA_BATCH_BANDS: Bands = [
  // three-stage-low-power-rocket at 4 m/s: 4.5e-4.
  ['batch.*.figures.maxAltitude', { rel: 5e-4 }],
  // three-stage-low-power-rocket's configuration b13e8ca2 at 8 m/s: 1.06e-3.
  ['batch.*.figures.maxVelocity', { rel: 1.1e-3 }],
  // 0.024 s.
  ['batch.*.figures.timeToApogee', { abs: 0.04 }],
  // simulation-extensions at 8 m/s: 0.66 s at 163 s, 4.01e-3.
  ['batch.*.figures.flightTime', { rel: 4.1e-3 }],
  // 1.9e-8.
  ['batch.*.figures.groundHitVelocity', { rel: 3e-8 }],
];

export const ASTRA_BANDS: Bands = [
  ['static', { rel: 1e-12, abs: 1e-15 }],
  ['masses', { rel: 1e-12, abs: 1e-15 }],
  ['parts', { rel: 1e-12, abs: 1e-15 }],
  ['stages', { rel: 1e-12, abs: 1e-15 }],
  // The drag terms' transcendentals are libm's, not Java's.
  ['sweep', { rel: 1e-10, abs: 1e-15 }],
  ...ASTRA_FLIGHT_BANDS,
  ...ASTRA_BATCH_BANDS,
];

export const withoutKeys = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (k, v: unknown) => (k === 'key' ? undefined : v)) as T;

/**
 * The flight's event sources renamed by first appearance within the flight. runScenario names each UUID by its first
 * appearance in the whole result, and the masses before the flight key their rows differently (OpenRocket by its
 * kernel's ids, astra by the app's), so the same part has another name on each side.
 */
export function flightPartsRenamed<T>(result: T): T {
  const r = result as { flight?: unknown };
  if (r.flight === undefined) return result;
  const names = new Map<string, string>();
  const flight: unknown = JSON.parse(JSON.stringify(r.flight), (_k, v: unknown) => {
    if (typeof v !== 'string' || !v.startsWith('part-')) return v;
    let name = names.get(v);
    if (!name) names.set(v, (name = `flight-part-${names.size + 1}`));
    return name;
  });
  return { ...result, flight };
}

/**
 * Flights whose apogee lands a share of a step from OpenRocket's (the contract's FLIGHT_OPTIONS pairs listed as
 * shifted, and the compare run's flights that need it), so everything after it
 * comes at another instant and a sample compared by time differs by the jump there (engine-astra/DIVERGENCE.md, "An
 * event a step apart"). Their events are compared in full, every type and source in order with their times, and their
 * summaries; their samples are not. Each band is the flight's above or wider.
 */
export const ASTRA_SHIFTED_BANDS: Bands = [
  // The drag table on simulation-extensions: the ground hit, 0.281 s.
  ['flight.events.*.time', { abs: 0.29, rel: 2e-3 }],
  ['flight.branches.*.events.*.time', { abs: 0.29 }],
  // three-stage-low-power-rocket in configuration da326836: 3.7e-10.
  ['flight.summary.maxAcceleration', { rel: 1.1e-8 }],
  ['flight.summary.groundHitVelocity', { rel: 3e-8 }],
  ['flight.summary.deploymentVelocity', { rel: 2.9e-3 }],
  // RK6 on simulation-scripting: 0.0426 s.
  ['flight.summary.timeToApogee', { abs: 0.045 }],
  ...ASTRA_FLIGHT_BANDS,
];

/** A flight section without its samples: compared by time, they differ by the jumps after an event a step apart. */
export const withoutSamples = (result: Partial<ScenarioResult>): Partial<ScenarioResult> => {
  const flight = result.flight;
  if (!flight || 'error' in flight) return result;
  const { samples: _samples, ...rest } = flight;
  return { ...result, flight: rest as typeof flight };
};
