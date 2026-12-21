import { selectDesignName, selectShownSim, useWorkspaceStore } from '../../state/store';
import { FlightEventsTable } from './FlightEventsTable';
import { SimSummary } from './SimSummary';

/** Results ▸ Summary: the summary cards, with room for more columns, and the flight events. */
export function SummaryView() {
  const result = useWorkspaceStore((s) => selectShownSim(s).result ?? null);
  const simName = useWorkspaceStore((s) => selectShownSim(s).name);
  const designName = useWorkspaceStore(selectDesignName);
  return (
    // `relative` so the sr-only button labels scroll with this block instead of stretching the page.
    <div className="relative h-full space-y-4 overflow-y-auto p-3">
      <SimSummary sim={result} simName={simName} designName={designName} wide />
      <FlightEventsTable sim={result} />
    </div>
  );
}
