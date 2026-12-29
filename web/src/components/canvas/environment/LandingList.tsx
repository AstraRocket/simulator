import { useTranslation } from 'react-i18next';
import type { FlightResult } from '../../../engine/types';
import { fmtDegrees, fmtGroundDistance, useUnits } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import {
  bearingFromPad,
  distanceFromPad,
  landedPoint,
  landingLatLon,
  trackPoints,
} from '../../../services/flight/groundTrack';
import { flightBranches } from '../../../services/flight/flightColumns';
import { formatCoord } from '../../../services/map/slippyMap';
import { stageLabel } from '../../../i18n/format';
import { NO_VALUE } from '../../../i18n/noValue';
import { TermRow } from '../../common/TermRow';
import { useModelFlights } from '../useModelFlights';

/** Where each stage lands, under each aerodynamic model flown. */
export function LandingList({
  flight,
  sited = true,
}: {
  flight: { id: string; result: FlightResult };
  /** Off for a flight with no launch site of its own, whose coordinates would be the engine's default. */
  sited?: boolean;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');
  const branches = flightBranches(flight.result);
  const models = useModelFlights(flight.id, flight.result);
  const flown = [
    { model: models?.own, branches },
    ...(models?.others ?? []).map((m) => ({ model: m.name, branches: flightBranches(m.result) })),
  ];
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-1 text-xs">
      {flown.flatMap((f) =>
        f.branches.map((b, i) => {
          if (!trackPoints(b.series).length) return null;
          const p = landedPoint(b);
          const stage = branches.length > 1 ? stageLabel(t, i, b.name) : undefined;
          const who = [f.model, stage].filter((x) => x !== undefined).join(': ');
          // The kernel's own coordinate only: a locally projected one would disagree with the kernel and the export.
          const ll = p && landingLatLon(b.series);
          const away = p && `${fmtGroundDistance(dist, distanceFromPad(p))}, ${fmtDegrees(u, bearingFromPad(p))}`;
          return (
            <TermRow
              key={`${f.model ?? ''}:${i}`}
              label={who ? t('env.landing.stageLands', { stage: who }) : t('landing.lands')}
              detail={sited && away ? away : undefined}
            >
              {!away ? t('flight.notLanded') : !sited ? away : ll ? formatCoord(ll.lat, ll.lon, 5) : NO_VALUE}
            </TermRow>
          );
        }),
      )}
    </dl>
  );
}
