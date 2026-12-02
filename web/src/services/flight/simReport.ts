import type { FlightEventType } from '../../engine/openRocketEngine';

/** Calibers: stable from 1, marginal from 0.8 below that, over-stable past 6. Pad and rail exit read the same bands. */
export const STABILITY = { marginal: 0.8, stable: 1, overStable: 6 } as const;

export type RailBand = 'stable' | 'marginal' | 'unstable' | 'overStable';
export const railBand = (cal: number): RailBand =>
  cal > STABILITY.overStable
    ? 'overStable'
    : cal >= STABILITY.stable
      ? 'stable'
      : cal >= STABILITY.marginal
        ? 'marginal'
        : 'unstable';

export type StabilityState = 'ok' | 'marginal' | 'under' | 'over';
const STATE: Record<RailBand, StabilityState> = {
  stable: 'ok',
  marginal: 'marginal',
  unstable: 'under',
  overStable: 'over',
};

export function stabilityState(cal: number | null | undefined): StabilityState | null {
  if (cal == null || !Number.isFinite(cal)) return null;
  return STATE[railBand(cal)];
}

export function stabilityToneOf(state: StabilityState): string {
  return state === 'ok' ? 'text-ok-400' : state === 'under' ? 'text-danger-400' : 'text-warn-400';
}

const VERDICT: Record<RailBand, string> = {
  stable: 'stability.stable',
  marginal: 'stability.marginal',
  unstable: 'stability.unstable',
  overStable: 'stability.overStable',
};

// A finite margin, on the pad or at rail exit.
export function stabilityTone(cal: number): string {
  return stabilityToneOf(STATE[railBand(cal)]);
}

export function stabilityVerdictKey(cal: number): string {
  return VERDICT[railBand(cal)];
}

export const EVENT_LABEL: Record<string, string> = {
  APOGEE: 'flight.apogee',
  BURNOUT: 'flight.burnout',
  RECOVERY_DEVICE_DEPLOYMENT: 'flight.deploy',
  EJECTION_CHARGE: 'flight.ejection',
  GROUND_HIT: 'flight.landing',
};

export const EVENT_PRIORITY: readonly string[] = [
  'APOGEE',
  'BURNOUT',
  'RECOVERY_DEVICE_DEPLOYMENT',
  'EJECTION_CHARGE',
  'GROUND_HIT',
] satisfies FlightEventType[];

const DEPLOY: FlightEventType = 'RECOVERY_DEVICE_DEPLOYMENT';

// Deployments never merge, or a drogue at apogee would vanish; ties sort non-deploys first.
export function clusterEventLabels(
  events: { time: number; type: string }[],
  xOf: (t: number) => number,
  minGap = 20,
): { x: number; type: string }[] {
  const groups: { x: number; type: string }[] = [];
  const sorted = [...events].sort((a, b) => a.time - b.time || Number(a.type === DEPLOY) - Number(b.type === DEPLOY));
  for (const e of sorted) {
    const x = xOf(e.time);
    const last = groups[groups.length - 1];
    if (last && e.type !== DEPLOY && last.type !== DEPLOY && x - last.x < minGap) {
      if (EVENT_PRIORITY.indexOf(e.type) < EVENT_PRIORITY.indexOf(last.type)) last.type = e.type;
    } else {
      groups.push({ x, type: e.type });
    }
  }
  return groups;
}
