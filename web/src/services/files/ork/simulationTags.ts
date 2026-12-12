// cspell:ignore recoveryspeedwarning Lowspeedwarning recoverydroguemainhighspeedwarning recoverydroguemainlowspeedwarning -- OpenRocket .ork element names
import type { FlightSummary } from '../../../engine/types';
import type { SimPrefs } from '../../flight/simulations';
import type { OrkSimPrefs } from '../orkTypes';

/** In the order desktop writes them. */
export const FLIGHT_DATA_ATTRS: readonly (readonly [keyof FlightSummary, string])[] = [
  ['maxAltitude', 'maxaltitude'],
  ['maxVelocity', 'maxvelocity'],
  ['maxAcceleration', 'maxacceleration'],
  ['maxMachNumber', 'maxmach'],
  ['timeToApogee', 'timetoapogee'],
  ['flightTime', 'flighttime'],
  ['groundHitVelocity', 'groundhitvelocity'],
  ['launchRodVelocity', 'launchrodvelocity'],
  ['deploymentVelocity', 'deploymentvelocity'],
  ['optimumDelay', 'optimumdelay'],
];

export const OPTIONAL_FLIGHT_DATA: ReadonlySet<keyof FlightSummary> = new Set(['deploymentVelocity', 'optimumDelay']);

export const SIM_PREF_TAGS: readonly (readonly [keyof OrkSimPrefs & keyof SimPrefs, string])[] = [
  ['timeStep', 'timestep'],
  ['maxTime', 'maxtime'],
  ['deploymentSpeedWarn', 'recoveryspeedwarning'],
  // Capital L, as desktop writes and reads it.
  ['drogueLowSpeedWarn', 'drogueLowspeedwarning'],
  ['mainHighSpeedWarn', 'recoverydroguemainhighspeedwarning'],
  ['mainLowSpeedWarn', 'recoverydroguemainlowspeedwarning'],
];
