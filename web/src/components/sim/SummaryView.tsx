import { useTranslation } from 'react-i18next';
import { selectDesignName, selectShownFlight, selectShownSim, useWorkspaceStore } from '../../state/store';
import { useModelFlights } from '../canvas/useModelFlights';
import { EventComparisonTable } from './EventComparisonTable';
import { FlightEventsTable } from './FlightEventsTable';
import { SimSummary, SummaryCards } from './SimSummary';

/**
 * Results ▸ Summary: the summary cards, with room for more columns, and the flight events. With several models shown,
 * their figures and events compared instead of cards, then each one's own events.
 */
export function SummaryView() {
  const { t } = useTranslation();
  const simId = useWorkspaceStore((s) => selectShownSim(s).id);
  const result = useWorkspaceStore((s) => selectShownFlight(s).result ?? null);
  const simName = useWorkspaceStore((s) => selectShownSim(s).name);
  const designName = useWorkspaceStore(selectDesignName);
  const models = useModelFlights(simId, result ?? undefined);
  const flights = models && result ? [{ name: models.own, result }, ...models.others] : [];
  const comparing = flights.length > 1;
  return (
    // `relative` so the sr-only button labels scroll with this block instead of stretching the page.
    <div className="relative h-full space-y-4 overflow-y-auto p-3">
      <SimSummary sim={result} simName={simName} designName={designName} wide cards={!models} />
      {comparing && <EventComparisonTable flights={flights} />}
      {flights.length ? (
        flights.map((m) => (
          <div key={m.name} className="space-y-3">
            {!comparing && (
              <>
                <h3 className="text-sm font-semibold text-ink-strong">{m.name}</h3>
                <SummaryCards sim={m.result} wide label={`${t('sims.summary')} · ${m.name}`} />
              </>
            )}
            <FlightEventsTable sim={m.result} model={m.name} />
          </div>
        ))
      ) : (
        <FlightEventsTable sim={result} />
      )}
    </div>
  );
}
