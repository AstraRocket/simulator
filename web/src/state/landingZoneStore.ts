import { create } from 'zustand';
import type { HourLanding } from '../services/flight/forecastHours';
import type { EnsembleFlights } from '../services/flight/flyEnsemble';
import { landingIn3d, rememberLandingIn3d } from '../services/map/tileLayer';
import type { LandingOutlooks } from '../services/landing/landingOutlook';
import { landingFlights, rememberLandingFlights } from '../services/landing/landingFlights';

type Unfinished = { kind: 'idle' } | { kind: 'busy'; text: string } | { kind: 'error'; message: string };

export type LandingZoneRun =
  Unfinished | { kind: 'done'; flights: EnsembleFlights; outlooks: LandingOutlooks; validUnix: number };
export type LandingHoursRun = Unfinished | { kind: 'done'; hours: HourLanding[]; timezone: string | undefined };

const IDLE = { kind: 'idle' } as const;

/** The last run, with the result it was for: the Landing view runs it, the 3D path draws it too. */
const useLandingZone = create<{ of: unknown; run: LandingZoneRun }>(() => ({ of: null, run: IDLE }));
const useLandingHours = create<{ of: unknown; run: LandingHoursRun }>(() => ({ of: null, run: IDLE }));

export const setLandingZone = (of: unknown, run: LandingZoneRun): void => useLandingZone.setState({ of, run });
export const setLandingHours = (of: unknown, run: LandingHoursRun): void => useLandingHours.setState({ of, run });

export const clearLandingZone = (): void => setLandingZone(null, IDLE);
export const clearLandingHours = (): void => setLandingHours(null, IDLE);

/** For a view that is closing: its flights stop with it, so nothing would finish a run left busy. */
export const dropBusyLandingZone = (): void => {
  if (useLandingZone.getState().run.kind === 'busy') clearLandingZone();
};
export const dropBusyLandingHours = (): void => {
  if (useLandingHours.getState().run.kind === 'busy') clearLandingHours();
};

/** Idle for any result but the one it was for, so another flight or a re-run never shows it. */
export const useLandingZoneFor = (result: unknown): LandingZoneRun =>
  useLandingZone((s) => (s.of === result ? s.run : IDLE));
export const useLandingHoursFor = (result: unknown): LandingHoursRun =>
  useLandingHours((s) => (s.of === result ? s.run : IDLE));

export const useLandingZoneBusy = (): boolean => useLandingZone((s) => s.run.kind === 'busy');
export const useLandingHoursBusy = (): boolean => useLandingHours((s) => s.run.kind === 'busy');

const useLandingView = create<{ in3d: boolean }>(() => ({ in3d: landingIn3d() }));

export const setLandingIn3d = (in3d: boolean): void => {
  rememberLandingIn3d(in3d);
  useLandingView.setState({ in3d });
};

export const useLandingIn3d = (): boolean => useLandingView((s) => s.in3d);

const useLandingFlightsState = create<{ n: number }>(() => ({ n: landingFlights() }));

/** One count for both landing buttons. */
export const useLandingFlights = (): number => useLandingFlightsState((s) => s.n);

export const setLandingFlights = (n: number): void => {
  useLandingFlightsState.setState({ n: rememberLandingFlights(n) });
};
