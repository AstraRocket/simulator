import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtNum, fmtUpTo, withUnit } from '../../i18n/format';
import { useScopedUnit } from '../common/useScopedUnit';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { QNum } from '../sim/QNum';
import {
  canopyDiameterBeside,
  canopyRoundUp,
  classifyRate,
  DROGUE_BAND,
  MAIN_BAND,
  rateUnderCdA,
  spillHoleShare,
  type RateVerdict,
} from '../../services/flight/recoverySizing';
import type { Companions } from '../../services/flight/companionCanopies';
import { componentName } from '../../services/app/warningText';
import { smallButton } from '../common/smallButton';

const VERDICT_TONE: Record<RateVerdict, string> = {
  slow: 'text-warn-400',
  main: 'text-ok-400',
  between: 'text-warn-400',
  drogue: 'text-ok-400',
  fast: 'text-warn-400',
};

const useBtn = smallButton('tight', 'soft');

export function SizingFigures({
  massKg,
  cd,
  rho,
  diameterM,
  rateMs,
  onUse,
  companions,
  spillHoleM = 0,
}: {
  massKg: number;
  cd: number;
  /** kg/m³ */
  rho: number;
  diameterM: number | null;
  rateMs?: number | null;
  onUse?: (diameterM: number) => void;
  /** The canopies open beside this one: each size below covers only the drag they leave missing. */
  companions?: Companions;
  /** m: the spill hole this canopy flies (the MMRocket model's), kept in every size below. */
  spillHoleM?: number;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const rateUnit = useScopedUnit(unitScope('recovery', 'rate'), 'velocity');
  const mainUnit = useScopedUnit(unitScope('recovery', 'mainD'), 'length');
  const drogueUnit = useScopedUnit(unitScope('recovery', 'drogueD'), 'length');
  const targetUnit = useScopedUnit(unitScope('recovery', 'targetD'), 'length');
  const [target, setTarget] = useState<number | null>(null);
  const holeUnit = u.at(unitScope('recovery', 'spillHole'), 'length');

  // Bands are authored in ft/s, so one decimal with trailing zeros dropped reads cleanly in both.
  const rateBand = (minSi: number, maxSi: number) =>
    withUnit(`${fmtUpTo(rateUnit.toUi(minSi), 1)}–${fmtUpTo(rateUnit.toUi(maxSi), 1)}`, rateUnit.sym);

  const otherCdA = companions?.cdA ?? 0;
  const ownCdA =
    diameterM != null && diameterM > 0 && cd > 0
      ? (cd * spillHoleShare(spillHoleM, diameterM) * Math.PI * diameterM * diameterM) / 4
      : 0;
  const rate = rateMs ?? (ownCdA > 0 ? rateUnderCdA(massKg, ownCdA + otherCdA, rho) : null);
  const verdict = rate != null && Number.isFinite(rate) ? classifyRate(rate) : null;
  const othersRate = otherCdA > 0 ? rateUnderCdA(massKg, otherCdA, rho) : null;
  // Null: the other canopies alone come down slowly enough.
  const sized = (rateTarget: number, sym: string): number | null => {
    const d = canopyDiameterBeside(massKg, rateTarget, cd, rho, otherCdA, spillHoleM);
    return d == null ? null : canopyRoundUp(d, sym);
  };
  const mainD = sized(MAIN_BAND.target, mainUnit.sym);
  const drogueD = sized(DROGUE_BAND.target, drogueUnit.sym);
  const targetD = target != null && target > 0 ? sized(target, targetUnit.sym) : undefined;

  const othersAlone = (label: string) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-xs text-ink-muted">{label}</span>
      <span className="text-xs text-ink-faint">
        {t('recovery.othersAlone', { rate: withUnit(fmtUpTo(rateUnit.toUi(othersRate ?? 0), 1), rateUnit.sym) })}
      </span>
    </div>
  );

  const row = (label: string, d: number | null, unit: typeof mainUnit, useLabel: string) =>
    d == null ? (
      othersAlone(label)
    ) : (
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-ink-muted">{label}</span>
        <span className="flex items-baseline gap-2 text-sm tabular-nums text-ink">
          <span>
            Ø {unit.fmt(d)} {unit.chip(label)}
          </span>
          {onUse && Number.isFinite(d) && (
            <button type="button" className={useBtn} aria-label={useLabel} onClick={() => onUse(d)}>
              {t('recovery.use')}
            </button>
          )}
        </span>
      </div>
    );

  return (
    <div className="space-y-2">
      {rate != null && verdict != null && (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-ink-muted">{t('recovery.thisChute')}</span>
          <span className="text-sm tabular-nums">
            <span className={VERDICT_TONE[verdict]}>{rateUnit.fmt(rate, 1)}</span>{' '}
            {rateUnit.chip(t('recovery.thisChute'))}{' '}
            <span className="text-ink-faint">({t(`recovery.verdict.${verdict}`)})</span>
          </span>
        </div>
      )}
      {row(
        t('recovery.mainTarget', { range: rateBand(MAIN_BAND.min, MAIN_BAND.max) }),
        mainD,
        mainUnit,
        t('recovery.useMain'),
      )}
      {row(
        t('recovery.drogueTarget', { range: rateBand(DROGUE_BAND.min, DROGUE_BAND.max) }),
        drogueD,
        drogueUnit,
        t('recovery.useDrogue'),
      )}
      <QNum
        label={t('recovery.targetRate')}
        field="recoveryTargetRate"
        kind="velocity"
        u={u}
        stepSi={0.5}
        minSi={0.5}
        maxSi={100}
        value={target}
        onChange={setTarget}
      />
      {targetD !== undefined && row(t('recovery.atTarget'), targetD, targetUnit, t('recovery.useTarget'))}
      {companions && companions.names.length > 0 && (
        <p className="text-[10px] text-ink-faint">
          {t('recovery.withOthers', {
            names: companions.names
              .map((n) => componentName(n, t))
              .sort((a, b) => a.localeCompare(b))
              .join(', '),
          })}
        </p>
      )}
      {spillHoleM > 0 && (
        <p className="text-[10px] text-ink-faint">
          {t('recovery.keepsSpillHole', { hole: holeUnit.fmtSym(spillHoleM) })}
        </p>
      )}
      <p className="text-[10px] text-ink-faint">
        {t('recovery.atCd', { cd: fmtNum(cd, 2) })} {t('recovery.diametersEstimated')}
      </p>
    </div>
  );
}
