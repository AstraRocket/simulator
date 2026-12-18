import { useTranslation } from 'react-i18next';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { refusalKeys, type HourLanding } from '../../services/flight/forecastHours';
import { bearingFromPad, distanceFromPad } from '../../services/flight/groundTrack';
import { hourLabel } from './map/hourMarks';

/** Where each forecast hour lands, or why it was not flown. */
export function HourTable({
  hours,
  stage,
  timezone,
  chosen,
}: {
  hours: readonly HourLanding[];
  stage: number;
  timezone: string | undefined;
  /** What marks the hour the others stand around. */
  chosen: string;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');
  return (
    <>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-ink-muted">
            <th className="pr-2 font-normal">{t('env.landing.hour')}</th>
            <th className="pr-2 font-normal">{t('landing.distance')}</th>
            <th className="pr-2 font-normal">{t('landing.bearing')}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums text-ink-strong">
          {hours.map((h) => {
            const p = h.landings[stage];
            const refused = refusalKeys(h).map((k) => t(k));
            return (
              <tr key={h.offset} className={h.offset === 0 ? 'text-accent-300' : ''}>
                <td>
                  {hourLabel(h.validMs, timezone)}
                  {h.offset === 0 && <span className="ml-1 text-ink-muted">{chosen}</span>}
                </td>
                {refused.length ? (
                  // One line per reason, so no locale's list separator is spliced in.
                  <td colSpan={2} className="text-ink-muted">
                    {refused.map((r) => (
                      <span key={r} className="block">
                        {r}
                      </span>
                    ))}
                  </td>
                ) : p ? (
                  <>
                    <td>{fmtGroundDistance(dist, distanceFromPad(p))}</td>
                    <td>{fmtDegrees(u, bearingFromPad(p))}</td>
                  </>
                ) : (
                  <td colSpan={2} className="text-ink-muted">
                    {t('flight.notLanded')}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-ink-muted">{t('env.landing.hoursNote')}</p>
    </>
  );
}
