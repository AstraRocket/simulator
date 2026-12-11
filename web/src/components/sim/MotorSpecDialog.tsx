import { useTranslation } from 'react-i18next';
import { useUnits } from '../../prefs/useUnits';
import type { MotorSpec } from '../../engine/types';
import { ThrustChart, SpecItem } from './MotorDetail';
import { initialThrust } from '../../services/motors/motorPicker';
import { specSamples } from '../../services/motors/motorMath';
import { specStats } from '../../services/motors/specStats';
import { useEngineReady } from '../../state/engineStore';
import { Dialog } from '../common/Dialog';
import { inUserUnit, ejectionDelayText } from './motorFormat';
import { withFixedUnit } from '../../i18n/format';
import { motorName } from '../../services/motors/motorName';
import { NoCurveNote } from './MotorPanelParts';

export function MotorSpecDialog({ motor, onClose }: { motor: MotorSpec; onClose: () => void }) {
  const { t } = useTranslation();
  const u = useUnits();

  const samples = specSamples(motor);
  // Burn and average are the kernel's (ThrustCurveMotor.computeStatistics), so blank until it answers.
  // Read on each render: the engine becoming ready re-renders this and swaps the curve's figures for the kernel's.
  useEngineReady();
  const stats = specStats(motor);
  const impulse = stats.impulse;
  const max = stats.maxThrust;
  const burn = stats.burnTime;
  const avg = stats.fromKernel ? stats.averageThrust : null;
  const init = initialThrust(samples);
  const g = withFixedUnit;
  // MotorSpec is SI.
  const q = (quantity: Parameters<typeof u.fmt>[0], si: number | null, d?: number) => inUserUnit(u, quantity, si, 1, d);
  const delay = ejectionDelayText(motor.ejectionDelay, t);

  return (
    <Dialog
      id="motorSpec"
      eyebrow={motor.manufacturer || undefined}
      title={motorName(motor)}
      onClose={onClose}
      layout="pad"
      size="lg"
    >
      {samples.length >= 2 ? <ThrustChart samples={samples} avg={avg} burn={burn} /> : <NoCurveNote />}

      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <SpecItem label={t('prop.diameter')} value={q('motorDimensions', motor.diameter)} />
        <SpecItem label={t('prop.length')} value={q('motorDimensions', motor.length)} />
        <SpecItem label={t('motorDlg.totalWeight')} value={q('mass', motor.masses[0]!)} />
        <SpecItem label={t('sims.delay')} value={delay} />
        <SpecItem label={t('motorDlg.avgThrust')} value={q('force', avg, 1)} />
        <SpecItem label={t('motorDlg.maxThrust')} value={q('force', max, 1)} />
        <SpecItem label={t('motorDlg.initialThrust') + '*'} value={q('force', init, 1)} />
        <SpecItem label={t('motorDlg.totalImpulse')} value={q('impulse', impulse, 1)} />
        <SpecItem label={t('motorDlg.burnTime')} value={g(burn, t('units.second'), 2)} />
        {motor.curveSrc && <SpecItem label={t('motorDlg.curve')} value={motor.curveSrc} />}
      </dl>
      <p className="mt-2 text-[11px] leading-snug text-ink-faint">{t('motorDlg.initialNote')}</p>
    </Dialog>
  );
}
