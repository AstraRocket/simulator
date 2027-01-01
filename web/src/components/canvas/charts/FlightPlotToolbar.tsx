import { useTranslation } from 'react-i18next';
import { PLOT_PLACES, PLOT_PRESETS, type FlightPlot } from '../../../services/flight/flightPlot';
import { fireAction } from '../../../state/fireAction';
import { byLabel } from '../../common/byLabel';
import { Check } from '../../common/Check';
import { ToggleButton } from '../../common/ToggleButton';
import { CUSTOM_PLOT, savedValue, type SavedPlots } from './useSavedPlots';

const PRESET_LABEL = new Map(PLOT_PRESETS.map((p) => [p.id, p.labelKey]));

function Choices({ choices }: { choices: readonly (readonly [string, string])[] }) {
  return choices.map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

export function FlightPlotToolbar({
  plot,
  plots,
  onChange,
  onPick,
}: {
  plot: FlightPlot;
  plots: SavedPlots;
  onChange: (patch: Partial<FlightPlot>) => void;
  /** Another plot is on screen. */
  onPick: () => void;
}) {
  const { t } = useTranslation();
  const { lists, pick } = plots;
  const presets = byLabel(
    PLOT_PRESETS.map((p) => p.id),
    (id) => t(PRESET_LABEL.get(id) ?? id),
  );
  const places = PLOT_PLACES.filter((place) => lists[place].length);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
      <select
        value={plots.value}
        onChange={(e) =>
          fireAction(
            pick(e.target.value).then((picked) => {
              if (picked) onPick();
            }),
          )
        }
        aria-label={t('flightPlot.presetLabel')}
        title={t('flightPlot.presetLabel')}
        className="max-w-full rounded-full bg-raised px-2.5 py-1 text-[11px] font-medium text-ink-soft ring-1 ring-line/10 focus:outline-none focus:ring-accent-500"
      >
        {plots.hasCustom && <option value={CUSTOM_PLOT}>{t('flightPlot.custom')}</option>}
        {places.map((place) => (
          <optgroup key={place} label={t(`flightPlot.group.${place}`)}>
            <Choices
              choices={byLabel(
                lists[place].map((p) => p.name),
                (name) => name,
              ).map(([name]) => [savedValue(place, name), name] as const)}
            />
          </optgroup>
        ))}
        {places.length ? (
          <optgroup label={t('flightPlot.presets')}>
            <Choices choices={presets} />
          </optgroup>
        ) : (
          <Choices choices={presets} />
        )}
      </select>
      <ToggleButton
        active={plot.setup}
        onClick={() => onChange({ setup: !plot.setup })}
        className="rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-line/10"
      >
        {t('flightPlot.setup')}
      </ToggleButton>
      <Check
        checked={plot.showEvents}
        onChange={(showEvents) => onChange({ showEvents })}
        label={t('flightPlot.showEvents')}
        className="text-[11px] text-ink-soft"
      />
      <Check
        checked={plot.showPoints}
        onChange={(showPoints) => onChange({ showPoints })}
        label={t('flightPlot.showPoints')}
        className="text-[11px] text-ink-soft"
      />
    </div>
  );
}
