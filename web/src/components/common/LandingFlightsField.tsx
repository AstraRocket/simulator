import { useTranslation } from 'react-i18next';
import { setLandingFlights, useLandingFlights } from '../../state/landingZoneStore';
import { LANDING_FLIGHTS } from '../../services/landing/landingFlights';
import { NumberInput } from './NumberInput';

/** The one count of flights the landing buttons and the Landing estimator share. */
export function LandingFlightsField({ note, disabled }: { note: string; disabled: boolean }) {
  const { t } = useTranslation();
  const n = useLandingFlights();
  const label = t('env.landing.flights');
  return (
    <div className="space-y-1 pt-3">
      <div className="flex items-center gap-2 text-xs">
        <span className="text-ink-muted">{label}</span>
        {/* The slider is a duplicate control, kept out of the tab order and a11y tree. */}
        <input
          type="range"
          min={LANDING_FLIGHTS.min}
          max={LANDING_FLIGHTS.max}
          step={1}
          value={n}
          disabled={disabled}
          aria-hidden
          tabIndex={-1}
          onChange={(e) => setLandingFlights(Number(e.target.value))}
          className="min-w-0 flex-1 accent-accent-500 disabled:opacity-40"
        />
        <NumberInput
          value={n}
          onChange={(v) => {
            if (v !== null) setLandingFlights(v);
          }}
          step={1}
          min={LANDING_FLIGHTS.min}
          max={LANDING_FLIGHTS.max}
          disabled={disabled}
          ariaLabel={label}
          className="w-16 rounded bg-raised px-1 py-0.5 text-right tabular-nums text-ink-strong ring-1 ring-line/10"
        />
      </div>
      <p className="text-xs text-ink-muted">{note}</p>
    </div>
  );
}
