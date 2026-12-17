import { useSyncExternalStore } from 'react';
import { userKeyStore } from '../storage/userKey';

export const altimeterCloudKeyStore = userKeyStore('altimetercloud:apikey');

/** Each prediction asks for six grids, and the grids' limit runs out before the winds' does. */
const GRIDS_PER_RUN = 6;
const GRID_LIMITS = { public: { fiveMinutes: 20, hour: 120 }, withKey: { fiveMinutes: 60, hour: 400 } };

/** Whole landing zone predictions the service's limits leave room for. */
export function predictionsAllowed(withKey: boolean): { fiveMinutes: number; hour: number } {
  const { fiveMinutes, hour } = withKey ? GRID_LIMITS.withKey : GRID_LIMITS.public;
  return { fiveMinutes: Math.floor(fiveMinutes / GRIDS_PER_RUN), hour: Math.floor(hour / GRIDS_PER_RUN) };
}

interface Trouble {
  /** The key the service turned down. It refuses every request that carries one, so requests go without it. */
  refusedKey: string | undefined;
  overLimit: boolean;
}

const NONE: Trouble = { refusedKey: undefined, overLimit: false };
let trouble = NONE;
const listeners = new Set<() => void>();

export function noteAltimeterCloudTrouble(change: Partial<Trouble>): void {
  trouble = { ...trouble, ...change };
  for (const l of listeners) l();
}

export const resetAltimeterCloudTrouble = (): void => noteAltimeterCloudTrouble(NONE);

export const altimeterCloudTrouble = (): Trouble => trouble;

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
};

export const useAltimeterCloudTrouble = (): Trouble => useSyncExternalStore(subscribe, altimeterCloudTrouble);

/** The saved key, unless it is the one that was turned down. */
export function usableAltimeterCloudKey(): string | undefined {
  const key = altimeterCloudKeyStore.read();
  return key === trouble.refusedKey ? undefined : key;
}
