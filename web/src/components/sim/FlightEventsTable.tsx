import { useMemo } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { fmtNum, stageLabel } from '../../i18n/format';
import { NO_VALUE } from '../../i18n/noValue';
import type { FlightResult } from '../../engine/api';
import { EVENT_NAME, eventRows, type EventRow } from '../../services/flight/flightEvents';
import { unitScope } from '../../prefs/units';
import { useUnits } from '../../prefs/useUnits';
import { UnitChip } from '../common/UnitChip';
import { componentName } from '../../services/app/warningText';
import { CardGroup } from '../common/CardGroup';
import { eventExtras } from './flightSheet';

const NUM = 'py-1 pl-2 text-right tabular-nums';

function Extras({ row }: { row: EventRow }) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const parts = eventExtras(row, t, u);
  if (!parts.length) return null;
  return <div className="pb-1 pl-2 text-[10px] leading-snug text-ink-faint">{parts.join(' · ')}</div>;
}

export function FlightEventsTable({ sim }: { sim: FlightResult | null }) {
  const t = useLauncherT('shown');
  const u = useUnits();
  const alt = u.at(unitScope('events', 'altitude'), 'distance');
  const spd = u.at(unitScope('events', 'velocity'), 'velocity');
  const rng = u.at(unitScope('events', 'range'), 'distance');
  const rows = useMemo(() => eventRows(sim), [sim]);
  const staged = (sim?.branches?.length ?? 0) > 1;
  const stageName = (r: EventRow) => (staged ? stageLabel(t, r.branch, r.branchName) : '');
  if (!sim || !rows.length) return null;

  return (
    <CardGroup title={t('flight.events')} region>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-line/10 text-[10px] uppercase tracking-wide text-ink-muted">
              <th scope="col" className="py-1 text-left font-normal">
                {t('flight.event')}
              </th>
              <th scope="col" className="py-1 pl-2 text-right font-normal">
                {t('flight.time')}
              </th>
              <th scope="col" className="py-1 pl-2 text-right font-normal">
                <span className="block">{t('flight.altitude')}</span>
                <UnitChip
                  label={t('flight.altitude')}
                  quantity="distance"
                  scope={unitScope('events', 'altitude')}
                  className="text-[10px]"
                />
              </th>
              <th scope="col" className="py-1 pl-2 text-right font-normal">
                <span className="block">{t('flight.velocity')}</span>
                <UnitChip
                  label={t('flight.velocity')}
                  quantity="velocity"
                  scope={unitScope('events', 'velocity')}
                  className="text-[10px]"
                />
              </th>
              {/* In the Velocity column's unit, so one menu sets all three. */}
              {(['csv.head.verticalVelocity', 'csv.head.horizontalVelocity'] as const).map((key) => (
                <th key={key} scope="col" className="py-1 pl-2 text-right font-normal">
                  <span className="block">{t(key)}</span>
                  <span className="text-[10px] normal-case">{spd.sym}</span>
                </th>
              ))}
              <th scope="col" className="py-1 pl-2 text-right font-normal">
                <span className="block">{t('flight.range')}</span>
                <UnitChip
                  label={t('flight.range')}
                  quantity="distance"
                  scope={unitScope('events', 'range')}
                  className="text-[10px]"
                />
              </th>
            </tr>
          </thead>
          {rows.map((r) => (
            <tbody key={r.key} className="border-b border-line/5 last:border-0">
              <tr>
                <th scope="row" className="py-1 text-left font-medium text-ink">
                  {t(EVENT_NAME[r.type]!)} {/* The {' '} keeps copied text from running the names together. */}
                  {r.source && (
                    <span className="ml-1 font-normal text-ink-faint">{componentName(r.source, t)}</span>
                  )}{' '}
                  {staged && (
                    <span className="ml-1 whitespace-nowrap rounded bg-raised px-1 text-[10px] font-normal text-ink-muted">
                      {stageName(r)}
                    </span>
                  )}
                </th>
                <td className={NUM}>{fmtNum(r.time, 2)}</td>
                <td className={NUM}>{r.altitude != null ? alt.fmt(r.altitude) : NO_VALUE}</td>
                <td className={NUM}>{r.velocity != null ? spd.fmt(r.velocity, 1) : NO_VALUE}</td>
                <td className={NUM}>{r.vertical != null ? spd.fmt(r.vertical, 1) : NO_VALUE}</td>
                <td className={NUM}>{r.horizontal != null ? spd.fmt(r.horizontal, 1) : NO_VALUE}</td>
                <td className={NUM}>{r.range != null ? rng.fmt(r.range) : NO_VALUE}</td>
              </tr>
              <tr>
                <td colSpan={7} className="p-0">
                  <Extras row={r} />
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>
    </CardGroup>
  );
}
