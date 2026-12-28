import { useTranslation } from 'react-i18next';
import type { ComponentNode } from '../../engine/types';
import { designSeparation, type FlightConfig, sepOverride, stageFlies } from '../../services/flight/flightConfigs';
import { useWorkspaceStore } from '../../state/store';
import { findStages } from '../../tree/findParts';
import { OverrideCard, OverrideNumber, OverrideRow, OverrideSelect, OverrideAltitude } from './OverrideFields';
import { overrideFieldLabel } from './overrideFieldLabel';
import { useUnits } from '../../prefs/useUnits';
import { fmtDelay, propAltitudeUnit } from './configColumns';
import { partLabel } from '../../i18n/format';
import { SEPARATION_EVENTS } from '../../services/design/componentFields';

export function SeparationSection({
  config,
  stage,
  separates,
  stagingNote = null,
}: {
  config: FlightConfig;
  stage: ComponentNode;
  separates: boolean;
  /** Why the separation event set can never come in this configuration, if it cannot. */
  stagingNote?: string | null;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const setSeparation = useWorkspaceStore((s) => s.setSeparation);
  const setStageFlies = useWorkspaceStore((s) => s.setStageFlies);
  const onCommit = useWorkspaceStore((s) => s.commitEdit);

  const id = stage.id as string;
  const flies = stageFlies(config, id);
  const onlyFlying = useWorkspaceStore(
    (s) => flies && findStages(s.tree).every((n) => n.id === id || !stageFlies(config, n.id as string)),
  );
  const over = sepOverride(config, id);
  const design = designSeparation(stage);
  const baseEvent = design.separationEvent;
  const event = over?.separationEvent ?? baseEvent;
  const alt = propAltitudeUnit(u, stage, 'separationAltitude');
  // As desktop's configuration table heads the stage: its name, else its type.
  const name = partLabel(t, stage);

  return (
    <OverrideCard name={name} overridden={!!over}>
      <OverrideRow first label={t('configs.flies')}>
        <input
          type="checkbox"
          checked={flies}
          aria-label={overrideFieldLabel(name, t('configs.flies'))}
          disabled={onlyFlying}
          title={onlyFlying ? t('configs.lastFlyingStage') : undefined}
          onChange={(e) => setStageFlies(config.id, id, e.target.checked)}
          className="accent-accent-500"
        />
      </OverrideRow>

      {!flies && <p className="mt-2 text-[11px] leading-snug text-ink-faint">{t('configs.groundedHint')}</p>}

      {flies && separates && (
        <>
          <OverrideSelect
            name={name}
            label={t('prop.separationEvent')}
            value={over?.separationEvent}
            designed={t(`separationEvent.${baseEvent}`)}
            options={SEPARATION_EVENTS.map((ev) => ({ value: ev, label: t(`separationEvent.${ev}`) }))}
            onChange={(v) => {
              setSeparation(config.id, id, 'separationEvent', v);
              onCommit();
            }}
            width="w-44"
          />

          <OverrideNumber
            name={name}
            label={t('prop.separationDelay')}
            value={over?.separationDelay ?? null}
            placeholder={fmtDelay(design.separationDelay)}
            step={0.5}
            min={0}
            unit={t('units.second')}
            onChange={(v) => setSeparation(config.id, id, 'separationDelay', v)}
            onCommit={onCommit}
          />

          {event.startsWith('altitude') && (
            <OverrideAltitude
              name={name}
              label={t('prop.separationAltitude')}
              si={over?.separationAltitude}
              designedSi={design.separationAltitude}
              unit={alt}
              onChange={(si) => setSeparation(config.id, id, 'separationAltitude', si)}
              onCommit={onCommit}
            />
          )}

          {event === 'never' && (
            <p className="mt-2 text-[11px] leading-snug text-ink-faint">{t('configs.neverSeparates')}</p>
          )}

          {stagingNote && <p className="mt-2 text-[11px] leading-snug text-warn-400">{stagingNote}</p>}
        </>
      )}
    </OverrideCard>
  );
}
