import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../i18n/keyedError';
import { PLOT_PLACES, type PlotPlace } from '../../../services/flight/flightPlot';
import { sameName } from '../../../services/app/names';
import { RadioGroup } from '../../common/RadioGroup';
import { StatusLine } from '../../common/StatusLine';
import { smallButton } from '../../common/smallButton';
import { DesignPropertiesDialog } from '../../layout/DesignPropertiesDialog';
import type { SavedPlots } from './useSavedPlots';

/** Names the plot, and for a new one says where it is kept. */
function PlotNameDialog({
  plots: { lists, shown, save, rename },
  renaming,
  run,
  onClose,
}: {
  plots: SavedPlots;
  renaming: boolean;
  run: (work: Promise<void>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [place, setPlace] = useState<PlotPlace>(shown?.place ?? 'browser');
  const name = shown?.plot.name ?? '';
  const taken = lists[place].map((p) => p.name).filter((n) => !renaming || !sameName(n, name));
  return (
    <DesignPropertiesDialog
      title={t(renaming ? 'flightPlot.renameTitle' : 'flightPlot.saveTitle')}
      confirmLabel={t('common.save')}
      initialName={name}
      takenNames={taken}
      duplicateText={t('flightPlot.replaces')}
      onCancel={onClose}
      onConfirm={(typed) => {
        onClose();
        run(renaming ? rename(typed) : save(typed, place));
      }}
    >
      {!renaming && (
        <RadioGroup
          legend={t('flightPlot.saveIn')}
          layout="stack"
          options={PLOT_PLACES}
          value={place}
          onChange={setPlace}
          fmt={(p) => t(`flightPlot.place.${p}`)}
          className="mt-3"
        />
      )}
    </DesignPropertiesDialog>
  );
}

/** Saves the plot on screen under a name, and renames or deletes the saved one. */
export function FlightPlotSaved({ plots, heading }: { plots: SavedPlots; heading: string }) {
  const { t } = useTranslation();
  const [naming, setNaming] = useState<'save' | 'rename' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { shown, save, remove } = plots;
  const run = (work: Promise<void>) => {
    setFailed(null);
    work.catch((e: unknown) => setFailed(errorText(e, t)));
  };
  const button = smallButton('chip', 'ink');
  return (
    <div className="space-y-1.5">
      <h3 className={heading}>{t('flightPlot.saved')}</h3>
      <p className="break-words text-xs text-ink-soft">
        {shown ? shown.plot.name : t('flightPlot.notSaved')}
        {shown && (
          <span className="block text-[11px] text-ink-faint">
            {t(shown.changed ? 'flightPlot.changed' : `flightPlot.place.${shown.place}`)}
          </span>
        )}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {shown && (
          <button
            type="button"
            disabled={!shown.changed}
            onClick={() => run(save(shown.plot.name, shown.place))}
            className={button}
          >
            {t('common.save')}
          </button>
        )}
        <button type="button" onClick={() => setNaming('save')} className={button}>
          {t('flightPlot.saveAs')}
        </button>
        {shown && (
          <>
            <button type="button" onClick={() => setNaming('rename')} className={button}>
              {t('library.rename')}
            </button>
            <button type="button" onClick={() => run(remove())} className={button}>
              {t('common.delete')}
            </button>
          </>
        )}
      </div>
      <StatusLine tone="danger">{failed}</StatusLine>
      {naming && (
        <PlotNameDialog plots={plots} renaming={naming === 'rename'} run={run} onClose={() => setNaming(null)} />
      )}
    </div>
  );
}
