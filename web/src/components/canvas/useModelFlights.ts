import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlightResult } from '../../engine/types';
import { AERO_MODEL_LABELS } from '../../services/flight/aeroModel';
import { shownModels } from '../../services/flight/modelComparison';
import { selectModelComparisonFor, useWorkspaceStore } from '../../state/store';

export interface ModelFlight {
  model: string;
  name: string;
  result: FlightResult;
  /** Its place among all the models flown, the simulation's own at 0: its color and edge whatever else is shown. */
  slot: number;
}

export interface ModelFlights {
  /** The name of the model the shown flight flew. */
  own: string;
  ownSlot: number;
  others: ModelFlight[];
}

/** The same simulation under the other aerodynamic models picked; null unless `result` is the first one picked. */
export function useModelFlights(simId: string | undefined, result: FlightResult | undefined): ModelFlights | null {
  const { t } = useTranslation();
  const comparison = useWorkspaceStore((s) => (simId === undefined ? null : selectModelComparisonFor(s, simId)));
  const hidden = useWorkspaceStore((s) => s.hiddenModels);
  return useMemo(() => {
    const [first, ...others] = (comparison && shownModels(comparison, hidden)) ?? [];
    // A later run of the simulation is another flight, which the others are not compared with.
    if (!first || first.result !== result) return null;
    return {
      own: t(AERO_MODEL_LABELS[first.model]),
      ownSlot: first.slot,
      others: others.map((f) => ({ ...f, name: t(AERO_MODEL_LABELS[f.model]) })),
    };
  }, [comparison, hidden, result, t]);
}
