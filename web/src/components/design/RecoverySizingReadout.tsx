import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentNode, FlightResult } from '../../engine/types';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { num } from '../../tree/nodeProps';
import { useWorkspaceStore, selectActive, selectConfig, selectOutdated } from '../../state/store';
import { flownMotorCopies } from '../../services/flight/powerClass';
import { deviceDescent, sharedDeviceNames, type RecoveryDeviceRef } from '../../services/flight/recoveryFlown';
import { isDefaultComponentName, kernelComponentName } from '../../services/app/warningText';
import { flightBranches } from '../../services/flight/flightColumns';
import { stageLabel } from '../../i18n/format';
import { airDensity, descentMass } from '../../services/flight/recoverySizing';
import { Dialog } from '../common/Dialog';
import { SizingFigures } from '../tools/SizingFigures';
import type { NodeEditProps } from './DimensionFields';
import { commitWith } from './fieldHelpers';
import { ReadoutOpener } from './ReadoutOpener';
import { KERNEL_DEFAULTS } from '../../tree/kernelDefaults';
import { deviceStageIndex, stageDescent } from '../../services/flight/stageDescent';
import { keptDryMass } from '../../services/design/buildRocket';
import { flownCompanions, flownSpillHole, plannedCompanions } from '../../services/flight/companionCanopies';
import { flownAeroModel } from '../../services/flight/aeroModel';
import { effectivePrefs } from '../../services/flight/simulations';

export function RecoverySizingReadout({ node, onChange, onCommit }: NodeEditProps) {
  const { t } = useTranslation();
  return (
    <ReadoutOpener
      label={t('recovery.open')}
      dialog={(close) => (
        <Dialog id="recovery-sizing" title={t('recovery.title')} onClose={close} layer="over" layout="pad" size="md">
          <SizingBody node={node} onUse={(d) => commitWith(onChange, onCommit)({ diameter: d })} />
        </Dialog>
      )}
    />
  );
}

function SizingBody({ node, onUse }: { node: ComponentNode; onUse: (diameterM: number) => void }) {
  const { t } = useTranslation();
  const u = useUnits();
  const massUnit = u.at(unitScope('recovery', 'mass'), 'mass');
  const info = useWorkspaceStore((s) => s.info);
  const tree = useWorkspaceStore((s) => s.tree);
  const config = useWorkspaceStore(selectConfig);
  const launch = useWorkspaceStore((s) => selectActive(s).launch);
  // The model the active simulation flies, as its run does: only astra flies the MMRocket model.
  const model = useWorkspaceStore((s) => {
    const prefs = effectivePrefs(s.simPrefs, selectActive(s).prefs);
    return flownAeroModel(prefs.aeroModel, prefs.engine === 'astra');
  });
  const result = useWorkspaceStore((s) => (selectOutdated(s) ? null : selectActive(s).result));

  // The kernel flies the stored Cd even on Auto (Parachute.getComponentCD). Not `||`, which would replace a stored 0.
  const cd = num(node, 'cd', KERNEL_DEFAULTS.parachute.cd);
  const diameter = num(node, 'diameter');

  // By name only for results without ids: an unnamed device shares the kernel default name.
  const device = useMemo(() => {
    const name = kernelComponentName(node);
    return { id: node.id, name, nameShared: sharedDeviceNames(tree.components).has(name) };
  }, [node, tree]);
  const rocket = useWorkspaceStore((s) => s.rocket);
  const sizing = useMemo(() => {
    const flown = deviceDescent(result, device);
    const whole = descentMass(info?.mass, flownMotorCopies(tree, config));
    if (flown) {
      return {
        mass: flown.mass,
        rate: flown.rate,
        measured: true,
        branch: result ? branchName(t, result, flown, device) : '',
        companions: flownCompanions(tree, result, node, device, model) ?? plannedCompanions(tree, config, node, model),
      };
    }
    if (whole == null) return null;
    // With no run, a stage that separates comes down without the rest.
    const index = deviceStageIndex(tree, node.id as string);
    const stage =
      index == null ? null : stageDescent(tree, config, index, (keep) => keptDryMass(rocket, tree, config, keep));
    return {
      mass: stage?.mass ?? whole,
      rate: null,
      measured: false,
      branch: stage?.alone ? stageLabel(t, stage.alone.index, stage.alone.name) : '',
      companions: plannedCompanions(tree, config, node, model),
    };
  }, [info?.mass, tree, config, result, device, node, rocket, t, model]);

  if (sizing == null) return <p className="mt-3 text-xs text-ink-muted">{t('recovery.needsMotor')}</p>;
  return (
    <div className="mt-3 space-y-3">
      <p className="text-xs text-ink-muted">
        {/* Four keys: i18next cannot omit a fragment, and gluing would not translate. */}
        {t(
          sizing.measured
            ? sizing.branch
              ? 'recovery.forMassRunBranch'
              : 'recovery.forMassRun'
            : sizing.branch
              ? 'recovery.forMassStage'
              : 'recovery.forMass',
          { mass: `${massUnit.fmtSym(sizing.mass)}`, branch: sizing.branch },
        )}
      </p>
      <SizingFigures
        massKg={sizing.mass}
        cd={cd}
        rho={airDensity(launch)}
        diameterM={diameter > 0 ? diameter : null}
        rateMs={sizing.rate}
        onUse={onUse}
        companions={sizing.companions}
        spillHoleM={flownSpillHole(node, model)}
      />
    </div>
  );
}

// A cleared stage name flies under the kernel default, a bundle key TeaVM cannot look up.
function branchName(
  t: (key: string, opts?: Record<string, unknown>) => string,
  run: FlightResult,
  at: { branch: string; time: number },
  device: RecoveryDeviceRef,
): string {
  if (!at.branch) return '';
  const index = flightBranches(run).findIndex(
    (b) =>
      b.name === at.branch &&
      (b.events ?? []).some(
        (e) => e.time === at.time && (e.sourceId != null ? e.sourceId === device.id : e.source === device.name),
      ),
  );
  return stageLabel(t, Math.max(index, 0), isDefaultComponentName(at.branch) ? '' : at.branch);
}
