import { useTranslation } from 'react-i18next';
import type { FlightResult } from '../../engine/types';
import { useUnits } from '../../prefs/useUnits';
import { CardGroup } from '../common/CardGroup';
import { useLauncherT } from '../common/useLauncher';
import type { ComparedCell } from './comparedCell';
import { eventComparison, type ComparedEvent, type EventFigure } from './eventComparison';

const STICKY = 'sticky left-0 bg-surface pr-3 text-left';

/**
 * Each flight event once, with a line for each aerodynamic model under it. The first flight is the one compared with.
 */
export function EventComparisonTable({ flights }: { flights: readonly { name: string; result: FlightResult }[] }) {
  const { t } = useTranslation();
  const tl = useLauncherT('shown');
  const u = useUnits();
  const { figures, events } = eventComparison(flights, 0, tl, u);
  if (!events.length) return null;
  return (
    <CardGroup title={t('models.events')} region>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-ink-muted">
              <th scope="col" className={`${STICKY} py-1 font-medium`}>
                {t('flight.event')}
              </th>
              <th scope="col" className="px-2 py-1 text-left font-medium">
                {t('csv.head.model')}
              </th>
              {figures.map((f) => (
                <th key={f.id} scope="col" className="px-2 py-1 text-right font-medium">
                  <FigureName figure={f} />
                </th>
              ))}
            </tr>
          </thead>
          {events.map((e) => (
            <tbody key={e.key} className="border-t border-line/20">
              {flights.map(({ name }, i) => (
                <tr key={name}>
                  {i === 0 && (
                    <th
                      scope="rowgroup"
                      rowSpan={flights.length}
                      className={`${STICKY} py-1 align-top font-medium text-ink`}
                    >
                      <EventName event={e} />
                    </th>
                  )}
                  <th scope="row" className="whitespace-nowrap px-2 py-0.5 text-left font-normal text-ink-muted">
                    {name}
                  </th>
                  {e.cells.map((byFlight, k) => (
                    <Value key={figures[k]!.id} cell={byFlight[i]!} />
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </CardGroup>
  );
}

function FigureName({ figure }: { figure: EventFigure }) {
  return (
    <>
      {figure.label} <span className="whitespace-nowrap text-ink-faint">({figure.unit})</span>
    </>
  );
}

function EventName({ event }: { event: ComparedEvent }) {
  return (
    <>
      {event.event} {event.source && <span className="font-normal text-ink-faint">{event.source}</span>}{' '}
      {event.stage && (
        <span className="whitespace-nowrap rounded bg-raised px-1 text-[10px] font-normal text-ink-muted">
          {event.stage}
        </span>
      )}
    </>
  );
}

function Value({ cell }: { cell: ComparedCell | null }) {
  return (
    <td className="whitespace-nowrap px-2 py-0.5 text-right tabular-nums text-ink-strong">
      {cell?.value}
      {cell?.diff && <span className="ml-1 text-ink-muted">{cell.diff}</span>}
    </td>
  );
}
