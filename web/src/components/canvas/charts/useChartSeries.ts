import type { FillState } from '../../common/useFill';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { stageLabel } from '../../../i18n/format';
import { useSettings } from '../../../state/useSettings';
import { useModelFlights } from '../useModelFlights';
import {
  SERIES,
  buildTraces,
  extraSeries,
  pairSeries,
  visibleSeries,
  type Branch,
  type ChartFlight,
} from './flightChartTraces';

/** One trace per stage, and per model when every model was flown, labeled in the current language. */
export function useStageTraces(flight: ChartFlight) {
  const { t } = useTranslation();
  const models = useModelFlights(flight.id, flight.result);
  return useMemo(() => buildTraces(flight, (i, name) => stageLabel(t, i, name), models), [flight, t, models]);
}

const NONE_OFF: ReadonlySet<string> = new Set();

/** The stages, and which are shown, each under every model at once; the last one shown stays. */
export function useStageToggles(branches: readonly Branch[]) {
  // Exclusions, not inclusions, so a new flight shows all stages without a reset effect.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const stages = useMemo(() => [...new Map(branches.map((b) => [b.stage.key, b.stage])).values()], [branches]);
  // The model buttons can take away the only stage left on: then the rest show.
  const off = useMemo(() => (stages.every((s) => hidden.has(s.key)) ? NONE_OFF : hidden), [stages, hidden]);
  const isOn = (b: Pick<Branch, 'stage'>) => !off.has(b.stage.key);
  const toggleStage = (k: string) => {
    const next = new Set(off);
    if (next.has(k)) next.delete(k);
    else if (stages.filter((s) => !next.has(s.key)).length > 1) next.add(k);
    setHidden(next);
  };
  const selectedBranches = useMemo(() => branches.filter((b) => !off.has(b.stage.key)), [branches, off]);
  return { branches, stages, isOn, toggleStage, selectedBranches };
}

export type StageToggle = ReturnType<typeof useStageToggles>;

/** The traces of a flight, and which stages and series are shown. */
export function useChartSeries(flight: ChartFlight) {
  const { settings, update } = useSettings();

  const branches = useStageTraces(flight);
  // Memoized so each added panel's meta is a stable memo key.
  const { expressions } = flight.result;
  const extras = useMemo(() => extraSeries(branches, expressions), [branches, expressions]);
  const plain = useMemo(() => [...SERIES.filter((m) => !m.xy), ...extras], [extras]);
  const pairs = useMemo(() => pairSeries(settings.flightSeries, plain), [settings.flightSeries, plain]);
  const available = useMemo(() => [...SERIES, ...extras, ...pairs], [extras, pairs]);
  const on = useMemo(() => visibleSeries(settings.flightSeries, available), [settings.flightSeries, available]);

  const stageToggles = useStageToggles(branches);

  // Edits the saved list, not `on`, so a series this flight lacks keeps its place for the next.
  const saved = settings.flightSeries;
  const toggle = (k: string) =>
    update({ flightSeries: saved.includes(k) ? saved.filter((x) => x !== k) : [...saved, k] });
  const activeMetas = useMemo(() => available.filter((m) => on.includes(m.key)), [available, on]);

  return { ...stageToggles, extras, plain, pairs, on, saved, toggle, activeMetas };
}

export type ChartSeries = ReturnType<typeof useChartSeries>;

/** What either layout of the flight charts is given. */
export interface ChartLayoutProps {
  flight: ChartFlight;
  flow: boolean;
  series: ChartSeries;
  /** s: the end of the time axis. */
  maxT: number;
  onCsv: () => void;
  filling: FillState;
}
