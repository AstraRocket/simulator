import type { HazardKind } from '../../../services/altimeterCloud/landingHazards';

/** Plain colors, not tokens: they are painted on a canvas over imagery, the same in either theme. */
export const HAZARD_COLORS: Record<HazardKind, string> = {
  water: '#2f80ff',
  roads: '#ff9f1c',
  railways: '#c77dff',
  power: '#ffe14d',
  trees: '#2fae4e',
  turbines: '#00d5d5',
  steep: '#b5651d',
};

/** The landing zone on the 3D landscape: a pink that is in no hazard, nor in most ground. */
export const ZONE_COLORS = { line: '#ff1f8f', casing: '#ffffff', dotCasing: '#000000' } as const;

/** The forecast hours' landings in the 3D path: white, as on the flat map, and the flown hour blue. */
export const HOUR_COLORS = { line: '#ffffff', casing: '#000000', tag: '#0b1220', flown: '#38bdf8' } as const;
