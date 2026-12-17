import { useTranslation } from 'react-i18next';
import type { HazardKind } from '../../../services/altimeterCloud/landingHazards';
import { MapSwitch } from '../../common/map/MapSwitch';
import { AltimeterCloudCredit, HazardKey } from '../../common/LandingHazards';

/** What can be drawn around the flight from any camera, and what the arrows do not know. */
export function LandscapePanel({
  windKnown,
  wind,
  onWind,
  zone,
  onZone,
  predicted,
  hazards,
  hours,
  onHours,
  hoursFlown,
  hint,
}: {
  /** Whether the launch's wind is known. */
  windKnown: boolean;
  wind: boolean;
  onWind: (on: boolean) => void;
  zone: boolean;
  onZone: (on: boolean) => void;
  /** Whether a landing zone has been predicted for this flight. */
  predicted: boolean;
  /** The kinds it has data for; null when none could be fetched. */
  hazards: readonly HazardKind[] | null;
  hours: boolean;
  onHours: (on: boolean) => void;
  /** Whether the hours around the forecast have been flown for this flight. */
  hoursFlown: boolean;
  /** Says where to predict a zone when there is none. */
  hint: boolean;
}) {
  const { t } = useTranslation();
  if (!windKnown && !predicted && !hoursFlown && !hint) return null;
  return (
    <div className="max-h-72 max-w-72 space-y-1 overflow-y-auto rounded-md bg-surface/85 px-2 py-1.5 text-[11px] leading-snug text-ink-soft ring-1 ring-shade/40">
      {windKnown && <MapSwitch label={t('flight.landscapeWind')} on={wind} set={onWind} />}
      {windKnown && wind && <p className="text-ink-muted">{t('flight.landscapeWindNote')}</p>}
      {hoursFlown && <MapSwitch label={t('env.landing.showHours')} on={hours} set={onHours} />}
      {predicted ? (
        <>
          <MapSwitch label={t('flight.landscapeZone')} on={zone} set={onZone} />
          {zone && (
            <>
              <HazardKey kinds={hazards} />
              <AltimeterCloudCredit />
            </>
          )}
        </>
      ) : (
        hint && <p className="text-ink-muted">{t('flight.landscapeZoneHint')}</p>
      )}
    </div>
  );
}
