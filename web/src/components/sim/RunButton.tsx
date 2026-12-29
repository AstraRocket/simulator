import { useMemo } from 'react';
import { useLauncherT } from '../common/useLauncher';
import { Notice } from '../common/Notice';
import { RunToggleButton } from '../common/RunToggleButton';
import { useWorkspaceStore, selectActive, configOf } from '../../state/store';
import { useFlightHeld } from '../common/useFlightHeld';
import { useRunAllModels } from '../common/useRunAllModels';
import { primaryMotor } from '../../services/flight/flightConfigs';
import { useUnits } from '../../prefs/useUnits';
import { designBlocker, designBlockerText, unflyableSims, unflyableText } from '../../services/flight/runnability';
import { configPowerClass } from '../../services/flight/powerClass';
import { configDryMass } from '../../services/design/buildRocket';

export function RunButton({ className = '' }: { className?: string }) {
  const t = useLauncherT('active');
  const units = useUnits();
  // Not `selectRunIds` directly: a fresh array per call re-renders forever under zustand.
  const selectedIds = useWorkspaceStore((s) => s.selectedSimIds);
  const activeId = useWorkspaceStore((s) => selectActive(s).id);
  const runIds = useMemo(() => (selectedIds.length ? selectedIds : [activeId]), [selectedIds, activeId]);
  const sims = useWorkspaceStore((s) => s.sims);
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const busy = useWorkspaceStore((s) => s.simBusy);
  const held = useFlightHeld('sims');
  const built = useWorkspaceStore((s) => !!s.info);
  const rocket = useWorkspaceStore((s) => s.rocket);
  const runSims = useWorkspaceStore((s) => s.runSims);
  const cancelRun = useWorkspaceStore((s) => s.cancelRun);

  const models = useRunAllModels(runIds[0]!);

  const about = useMemo(
    () => runIds.map((id) => sims.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x),
    [runIds, sims],
  );
  const refused = useMemo(
    () =>
      unflyableSims(
        about,
        (sim) => primaryMotor(tree, configOf(configs, sim)),
        (sim) => {
          const config = configOf(configs, sim);
          return configPowerClass(tree, config, configDryMass(rocket, tree, config));
        },
      ),
    [about, tree, configs, rocket],
  );
  const flyable = about.length - refused.length;

  const design = useMemo(() => designBlocker(tree), [tree]);
  const blocked = !!held || !!design || flyable === 0;
  const notice =
    held ??
    (design
      ? designBlockerText(design, t)
      : refused.length
        ? refused.map((u) => unflyableText(u, t, units)).join(' ')
        : null);

  const label = busy ? t('sim.cancel') : flyable > 1 ? t('sim.runMany', { count: flyable }) : t('sim.run');

  return (
    <div className={`space-y-2 ${className}`}>
      <RunToggleButton
        busy={busy}
        label={label}
        onClick={() => (busy ? cancelRun() : runSims(runIds))}
        disabled={!busy && (!built || blocked)}
        className="w-full"
      />
      {/* One simulation at a time. */}
      {models && runIds.length === 1 && (
        <RunToggleButton
          busy={models.busy}
          label={models.label}
          onClick={models.onClick}
          disabled={!models.busy && (busy || !built || blocked)}
          title={t('models.runHint')}
          className="w-full"
        />
      )}
      {notice && !busy && !models?.busy && (
        <Notice tone="warn">
          <span aria-hidden="true">⚠</span>{' '}
          {!blocked && refused.length ? `${t('sim.skipping', { count: refused.length })} ` : ''}
          {notice}
        </Notice>
      )}
    </div>
  );
}
