import type { Simulation } from '../../services/flight/simulations';
import { pluggedFindings, type PluggedDependent } from '../../services/flight/pluggedCharges';
import { partLabel } from '../../i18n/format';
import { useFlightFindings } from './useFlightFindings';

const NONE: PluggedDependent[] = [];

export const usePluggedFindings = (sim: Simulation | null | undefined): PluggedDependent[] =>
  useFlightFindings(sim, pluggedFindings, NONE);

type T = (key: string, opts?: Record<string, unknown>) => string;

export const pluggedValues = (f: PluggedDependent, t: T) => ({
  part: partLabel(t, f.part),
  mounts: f.plugged.map((m) => partLabel(t, m)).join(', '),
});

export const pluggedWarningText = (f: PluggedDependent, t: T): string =>
  t(f.kind === 'device' ? 'sim.pluggedDevice' : 'sim.pluggedIgnition', pluggedValues(f, t));
