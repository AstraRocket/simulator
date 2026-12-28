// No imports: warning texts read these in the sim worker, which must load no i18n.

// Synthetic: not a kernel `FlightEvent.Type`, spelled like one so the table treats it alike.
export const MAX_Q = 'MAX_Q';

// Absent types are dropped: diagnostics reach the user via FlightWarnings; ALTITUDE is an internal deploy trigger.
export const EVENT_NAME: Record<string, string> = {
  LAUNCH: 'flightEvent.launch',
  IGNITION: 'flightEvent.ignition',
  LIFTOFF: 'flightEvent.liftoff',
  LAUNCHROD: 'flightEvent.railDeparture',
  [MAX_Q]: 'flightEvent.maxQ',
  BURNOUT: 'flightEvent.burnout',
  EJECTION_CHARGE: 'flightEvent.ejection',
  STAGE_SEPARATION: 'flightEvent.separation',
  APOGEE: 'flightEvent.apogee',
  RECOVERY_DEVICE_DEPLOYMENT: 'flightEvent.deploy',
  TUMBLE: 'flightEvent.tumble',
  GROUND_HIT: 'flightEvent.landing',
  SIMULATION_END: 'flightEvent.simEnd',
};
