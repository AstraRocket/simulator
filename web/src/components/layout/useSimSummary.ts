import { useStabilityBands } from '../../state/useStabilityBands';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore, selectActive, configOf } from '../../state/store';
import { useFlightHeld } from '../common/useFlightHeld';
import { configLabel } from '../../services/flight/flightConfigs';
import { highestRecordedOnly } from '../../services/flight/flightEvents';
import { isOutdated, simStatus } from '../../services/flight/simulations';
import { designBlocker } from '../../services/flight/runnability';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import type { StaticInfo } from '../../engine/api';
import { flightReadout, stabilityReadout } from './simSummaryReadouts';

export function useSimSummary(info: StaticInfo) {
  const { t } = useTranslation();
  const bands = useStabilityBands();
  const u = useUnits();
  const tree = useWorkspaceStore((s) => s.tree);
  const configs = useWorkspaceStore((s) => s.configs);
  const simPrefs = useWorkspaceStore((s) => s.simPrefs);
  const runs = useWorkspaceStore((s) => s.simRuns);
  const busy = useWorkspaceStore((s) => s.simBusy);
  const held = useFlightHeld('sims');
  const sim = useWorkspaceStore(selectActive);
  const runSims = useWorkspaceStore((s) => s.runSims);
  const cancelRun = useWorkspaceStore((s) => s.cancelRun);
  const setResultSimId = useWorkspaceStore((s) => s.setResultSimId);
  const setTab = useWorkspaceStore((s) => s.setTab);
  const setSimConfig = useWorkspaceStore((s) => s.setSimConfig);

  const config = configOf(configs, sim);
  const outdated = isOutdated(sim, tree, config, simPrefs);
  const status = simStatus(sim, runs, tree, outdated);
  const designBlocked = useMemo(() => !!designBlocker(tree), [tree]);
  const blocked = designBlocked || !!held;
  const massUnit = u.at(unitScope('stats', 'mass'), 'mass');
  const apogee = u.at(unitScope('sim', 'apogee'), 'distance');

  const summary = sim.result?.summary ?? sim.fileSummary?.summary;
  const flight = flightReadout({
    status,
    outdated,
    value: summary ? apogee.fmtSym(summary.maxAltitude) : null,
    onOpen: sim.result
      ? () => {
          setResultSimId(sim.id);
          setTab('results');
        }
      : null,
    t,
  });

  return {
    sim,
    busy,
    blocked,
    stability: stabilityReadout(info.stabilityCalibers, t, bands),
    mass: massUnit.fmtSym(info.mass),
    config,
    configs,
    configName: (c: typeof config) => configLabel(tree, c) || t('configs.noMotors'),
    setConfig: (configId: string) => setSimConfig(sim.id, configId),
    flight,
    // A flight cut off on the way up has a highest recorded point, not an apogee.
    flightLabel: t(sim.result && highestRecordedOnly(sim.result) ? 'sim.highestRecorded' : 'sim.apogee'),
    runLabel: busy ? t('summary.stop') : t('summary.run'),
    runTitle: busy ? t('sim.cancel') : (held ?? t('summary.runTitle', { name: sim.name })),
    onRun: () => (busy ? cancelRun() : runSims([sim.id])),
  };
}
