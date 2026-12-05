// astra's bands against OpenRocket (docs/ENGINE_PROPOSAL.md, "Comparisons"), shared by the contract suite and the compare run
// (tests/engine/astraCompareRun.kernel.test.ts), so both hold astra to the same agreement.
import type { Bands } from '../../src/engine/compareResults';
import type { ScenarioResult, SectionName } from './scenario';

/**
 * astra runs alone, with no other engine behind it, on the reads it implements; the rest are not run for it. The
 * bands are the agreement the port is held to: the same arithmetic in the same order, to rounding. Its mass rows are
 * keyed by the app's ids, not the kernel's UUIDs, so keys are left out of its comparison.
 */
// worstThetaDeg is left out: for three or more fins the CP is flat in roll angle, so the worst angle is a choice among
// values an ulp apart, and libm's sine rounds differently from the browser's (astraAero.kernel.test.ts checks the CP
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
 * astra's flights against OpenRocket's, from the measured BANDS of tests/engine/astraFlight.kernel.test.ts, which
 * compares every channel of these flights and more (engine-astra/DIVERGENCE.md says why each is as wide as it is).
 * Steps are the scenarios' 0.05 s. Measured on the 16 scenarios against the golden files (or-js), the largest
 * difference of each is in its comment.
 */
export const ASTRA_FLIGHT_BANDS: Bands = [
  // Detected events land within 0.8 of a step (0.04 s) of OpenRocket's, and an event after an apogee a step apart
  // moves with the rest of the flight, as the flight time does (6e-4). Measured: 0.093 s at 163 s, 5.7e-4.
  ['flight.events.*.time', { abs: 0.04, rel: 6e-4 }],
  ['flight.branches.*.events.*.time', { abs: 0.04, rel: 6e-4 }],
  // BANDS' summary figures. Measured: maxAltitude 6.9e-7, maxVelocity 2.0e-7, maxMachNumber 2.9e-6,
  // maxAcceleration 7.6e-14, flightTime 5.7e-4, groundHitVelocity 1.4e-8, deploymentVelocity 5.1e-5, timeToApogee
  // and optimumDelay 0.010 s; launchRodVelocity none.
  ['flight.summary.maxAltitude', { rel: 2e-6 }],
  ['flight.summary.maxVelocity', { rel: 3e-7 }],
  ['flight.summary.maxMachNumber', { rel: 3e-6 }],
  ['flight.summary.maxAcceleration', { rel: 1e-13 }],
  ['flight.summary.flightTime', { rel: 6e-4 }],
  ['flight.summary.groundHitVelocity', { rel: 2e-8 }],
  ['flight.summary.deploymentVelocity', { rel: 6e-5 }],
  ['flight.summary.launchRodVelocity', { rel: 2e-16 }],
  // The rail exit probe's rod: the crossing agrees to the last bit, and the guide offset added to it (the airframe's
  // aft end less the guide's station) can differ in its last bit. Measured: 1.3e-16.
  ['flight.summary.railLengthNeeded', { rel: 2e-16 }],
  ['flight.summary.timeToApogee', { abs: 0.04 }],
  ['flight.summary.optimumDelay', { abs: 0.04 }],
  // Each channel sampled at 25 times spread over the flight, so the samples move with the flight's length (6e-4,
  // 0.093 s for simulation-extensions) by the channel's rate over that time: measured 1.4 m of altitude (5.7e-3 of
  // the value), 0.11 m/s (5.3e-3), 0.032 m/s² (5.8e-3), 0.21 N of drag (1.0e-2), 0.54 N of thrust (2.4e-3), 4.4e-4 kg
  // (4.3e-5), 2.7e-5 m of CG (1.7e-5) and 3.3e-4 of Mach (5.1e-3), the samples' times by 5.7e-4. The attitude reads
  // the angle of attack, whose bands are wide (stability 0.6, CP 0.2, angle 5e-3 of their ranges): measured 0.081
  // calibers (5.3e-2), 0.011 m of CP (6.1e-3) and 3.3e-4 rad.
  ['flight.samples.time', { rel: 6e-4 }],
  ['flight.samples.altitude', { abs: 2, rel: 6e-3 }],
  ['flight.samples.velocity', { abs: 0.2, rel: 6e-3 }],
  ['flight.samples.acceleration', { abs: 0.05, rel: 6e-3 }],
  ['flight.samples.drag', { abs: 0.3, rel: 1.1e-2 }],
  ['flight.samples.thrust', { abs: 0.6, rel: 3e-3 }],
  ['flight.samples.mass', { abs: 5e-4, rel: 5e-5 }],
  ['flight.samples.cgLocation', { abs: 3e-5, rel: 2e-5 }],
  ['flight.samples.mach', { abs: 4e-4, rel: 6e-3 }],
  ['flight.samples.stability', { abs: 0.1, rel: 6e-2 }],
  ['flight.samples.cpLocation', { abs: 0.015, rel: 7e-3 }],
  ['flight.samples.aoa', { abs: 4e-4 }],
];

/**
 * astra's runBatch against OpenRocket's batchBySimulating. Each sample is astra's single flight to the bit
 * (astraBatch.kernel.test.ts), so these are the flight's summary bands where they hold. The batch's samples fly winds
 * of 0, 4 and 8 m/s, the last off a tilted rod, harder than the flights the summary bands were measured on, and three
 * figures go past them (engine-astra/DIVERGENCE.md): the maximum velocity, read from a weathercocking attitude, and the
 * maximum altitude and flight time after an event a step apart. Measured on the 16 scenarios against the golden files
 * (or-js), the largest difference of each is in its comment.
 */
const ASTRA_BATCH_BANDS: Bands = [
  // three-stage-low-power-rocket at 4 m/s: 4.3e-6.
  ['batch.*.figures.maxAltitude', { rel: 5e-6 }],
  // simulation-scripting at 8 m/s: 2.8e-5; astra's own moves 3.8e-5 with the wind turned one ulp.
  ['batch.*.figures.maxVelocity', { rel: 3e-5 }],
  // 0.011 s.
  ['batch.*.figures.timeToApogee', { abs: 0.04 }],
  // simulation-scripting at 8 m/s: apogee 0.8 of a step apart, then the main's altitude deployment under the drogue
  // on a landing step 0.33 s apart: 3.4e-3.
  ['batch.*.figures.flightTime', { rel: 3.5e-3 }],
  // 2.0e-8.
  ['batch.*.figures.groundHitVelocity', { rel: 3e-8 }],
];

export const ASTRA_BANDS: Bands = [
  ['static', { rel: 1e-12, abs: 1e-15 }],
  ['masses', { rel: 1e-12, abs: 1e-15 }],
  ['parts', { rel: 1e-12, abs: 1e-15 }],
  ['stages', { rel: 1e-12, abs: 1e-15 }],
  // Measured within 7.1e-12 of or-js; the drag terms' transcendentals are libm's, not the browser's.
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
 * summaries; their samples are not. Measured on the 11 pairs against or-js, the largest difference of each is in its
 * comment. On every pair each is within the spread of astra's own flights with the wind 1 to 3 ulp off (5 nudges):
 * astra moves its own maximum altitude by up to 2.5e-3, its flight time by 4.7e-3 and its events by 0.77 s.
 */
export const ASTRA_SHIFTED_BANDS: Bands = [
  // RK6 on simulation-extensions: the ground hit, 0.27 s.
  ['flight.events.*.time', { abs: 0.28 }],
  ['flight.branches.*.events.*.time', { abs: 0.28 }],
  // A stability table on three-stage-low-power-rocket: 1.0e-4, 7.8e-5 (the drag table: 7.8e-5), 7.8e-5, 1.0e-8.
  ['flight.summary.maxAltitude', { rel: 1.1e-4 }],
  ['flight.summary.maxVelocity', { rel: 8e-5 }],
  ['flight.summary.maxMachNumber', { rel: 8e-5 }],
  ['flight.summary.maxAcceleration', { rel: 1.1e-8 }],
  // RK6 on simulation-extensions: 1.7e-3; on tube-fin-rocket: deployment velocity 2.8e-3.
  ['flight.summary.flightTime', { rel: 1.8e-3 }],
  ['flight.summary.groundHitVelocity', { rel: 3e-8 }],
  ['flight.summary.deploymentVelocity', { rel: 2.9e-3 }],
  ...ASTRA_FLIGHT_BANDS,
];

/** A flight section without its samples: compared by time, they differ by the jumps after an event a step apart. */
export const withoutSamples = (result: Partial<ScenarioResult>): Partial<ScenarioResult> => {
  const flight = result.flight;
  if (!flight || 'error' in flight) return result;
  const { samples: _samples, ...rest } = flight;
  return { ...result, flight: rest as typeof flight };
};
