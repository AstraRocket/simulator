import { useTranslation } from 'react-i18next';
import { HAZARD_KINDS, type HazardKind, type HazardShares } from '../../services/altimeterCloud/landingHazards';
import { fmtPercent } from '../../i18n/format';
import { HAZARD_COLORS } from './map/hazardStyle';

/** A share too small for the drawn landings to settle still reads as "less than", never as none. */
function shareText(share: number): string {
  const pct = share * 100;
  return pct > 0 && pct < 0.5 ? `< ${fmtPercent(1)}` : fmtPercent(pct);
}

export function LandingHazards({ hazards }: { hazards: HazardShares | null }) {
  const { t } = useTranslation();
  if (!hazards) return <p className="text-xs text-warn-400">{t('outlook.unavailable')}</p>;
  return (
    <div className="space-y-1 text-xs">
      <table className="w-full">
        <caption className="text-left text-ink-muted">{t('outlook.title')}</caption>
        <tbody className="tabular-nums text-ink-strong">
          {HAZARD_KINDS.map((k) => {
            const share = hazards.byKind[k];
            return (
              <tr key={k}>
                <th scope="row" className="text-left font-normal">
                  <HazardName kind={k} />
                </th>
                <td className="text-right">
                  {share === undefined ? (
                    <span className="text-warn-400">{t('outlook.noData')}</span>
                  ) : (
                    shareText(share)
                  )}
                </td>
              </tr>
            );
          })}
          <tr className="font-semibold">
            <th scope="row" className="text-left">
              {t('outlook.any')}
            </th>
            <td className="text-right">{shareText(hazards.any)}</td>
          </tr>
        </tbody>
      </table>
      {hazards.covered < 0.995 && (
        <p className="text-warn-400">{t('outlook.covered', { share: fmtPercent(hazards.covered * 100) })}</p>
      )}
      <p className="text-ink-muted">{t('outlook.note')}</p>
    </div>
  );
}

function HazardName({ kind }: { kind: HazardKind }) {
  const { t } = useTranslation();
  return (
    <>
      <span
        aria-hidden
        className="mr-1.5 inline-block size-2.5 rounded-sm"
        style={{ background: HAZARD_COLORS[kind] }}
      />
      {t(`outlook.kind.${kind}`)}
    </>
  );
}

/** What each color on the ground is, and which kinds have no data, so their absence does not read as clear ground. */
export function HazardKey({ kinds }: { kinds: readonly HazardKind[] | null }) {
  const { t } = useTranslation();
  if (!kinds) return <p className="text-warn-400">{t('outlook.unavailable')}</p>;
  return (
    <ul>
      {HAZARD_KINDS.map((k) => (
        <li key={k}>
          <HazardName kind={k} />
          {!kinds.includes(k) && <span className="text-warn-400"> ({t('outlook.noData')})</span>}
        </li>
      ))}
    </ul>
  );
}

const SOURCES = [
  ['NOAA GEFS', 'https://registry.opendata.aws/noaa-gefs/'],
  ['© OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright'],
  ['© ESA WorldCover 2021 (CC BY 4.0)', 'https://esa-worldcover.org/'],
  ['Meta and WRI canopy heights (CC BY 4.0)', 'https://registry.opendata.aws/dataforgood-fb-forestsv2/'],
  ['Wind turbine registers', 'https://www.altimetercloud.com/api/docs/turbines/#credits'],
  ['Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'],
] as const;

/** AltimeterCloud asks for a link where its data is shown, beside each source's own credit. */
export function AltimeterCloudCredit() {
  const { t } = useTranslation();
  return (
    <p className="text-[11px] text-ink-faint">
      {[[t('outlook.credit'), 'https://www.altimetercloud.com/'] as const, ...SOURCES].map(([label, href], i) => (
        <span key={href}>
          {i > 0 && ' · '}
          <a className="text-accent-400 hover:underline" href={href} target="_blank" rel="noreferrer">
            {label}
          </a>
        </span>
      ))}
    </p>
  );
}
