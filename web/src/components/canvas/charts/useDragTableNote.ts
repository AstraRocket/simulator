import { useTranslation } from 'react-i18next';
import { aeroTablesOf } from '../../../services/flight/aeroTables';
import { useWorkspaceStore } from '../../../state/store';

// `LookupTableDragCalculator` books a table's whole CD as friction: pressure and base read 0.
const DRAG_SPLIT = new Set(['Cdf', 'Cdp', 'Cdb']);

/** What to say beside a shown part of the drag when the simulation flies a drag table; null otherwise. */
export function useDragTableNote(simId: string, keys: readonly string[]): string | null {
  const { t } = useTranslation();
  const table = useWorkspaceStore((s) => !!aeroTablesOf(s.sims.find((x) => x.id === simId)?.xmlExtra).dragLookup);
  return table && keys.some((k) => DRAG_SPLIT.has(k)) ? t('flight.dragTableSplit') : null;
}
