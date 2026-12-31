import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUnits } from '../../prefs/useUnits';
import { unitScope } from '../../prefs/units';
import { fmtNum, partLabel } from '../../i18n/format';
import { stageNodes } from '../../tree/treeWalk';
import { NO_VALUE } from '../../i18n/noValue';
import { useWorkspaceStore } from '../../state/store';
import { confirmDelete } from '../../state/confirmStore';
import { uuid } from '../../services/app/uuid';
import { DEFAULT_BAY_PRESSURE_PA, EJECTION_FIELD_LIMITS } from '../../services/flight/ejectionCharge';
import { PIN_SIZES, PIN_STRENGTH_N, type PinSize, type ShearPins } from '../../services/flight/ejectionBay';
import {
  altimeters,
  BACKUP_FACTOR,
  MOTOR_CHOICE,
  suggestedBackup,
  suggestedCharge,
  withChargeAltimeter,
} from '../../services/flight/recoveryCharges';
import {
  bayCharges,
  designBays,
  effectiveBay,
  pickBayCharge,
  stagePlanGaps,
  updateBay,
  type BayPins,
  type BayRecord,
  type DesignBay,
  type GroundTest,
  type PinSource,
  type StagePlanGaps,
  type TestResult,
} from '../../services/flight/recoveryBays';
import { QNum } from '../sim/QNum';
import { NumberRow } from '../common/NumberRow';
import { SelectRow } from '../common/SelectRow';
import { CardGroup } from '../common/CardGroup';
import { Disclosure } from '../common/Disclosure';
import { smallButton } from '../common/smallButton';
import { useScopedUnit } from '../common/useScopedUnit';
import { EjectionFigures } from '../tools/EjectionFigures';
import { PartSelect } from '../design/RecoveryWiring';
import { GroundTestDialog, type GroundTestEntry } from './GroundTestDialog';
import { backupOnly, useChargeChoices } from '../design/useChargeChoices';

// A rated size reads as its gauge, a measured pin as its force.
function pinText(pins: Pick<BayPins, 'size' | 'forceN'>, force: (n: number) => string): string {
  return pins.size ? `#${pins.size}` : force(pins.forceN);
}

function pinsText(
  pins: ShearPins,
  source: PinSource,
  t: (key: string, vars?: Record<string, unknown>) => string,
  force: (n: number) => string,
): string {
  if (source === 'bay') {
    if (pins.count === 0) return t('bays.pinsBayNone');
    return t('bays.pinsBay', { n: pins.count, pin: pinText(pins, force), each: force(pins.forceN) });
  }
  if (!pins.from) return t('ejectionBay.pinsDefault');
  if (pins.count === 0) return t('ejectionBay.pinsNone', { name: pins.from });
  return t('ejectionBay.pinsFrom', {
    n: pins.count,
    pin: pinText(pins, force),
    each: force(pins.forceN),
    name: pins.from,
  });
}

export function RecoveryBaysPane() {
  const { t } = useTranslation();
  const tree = useWorkspaceStore((s) => s.tree);
  const bays = useMemo(() => designBays(tree), [tree]);
  // Every stage, with or without a bay: its recovery plan decides the bays, so a stage with none says what to set.
  return (
    <div className="space-y-4 p-3">
      <p className="text-[11px] leading-snug text-ink-faint">{t('bays.hint')}</p>
      {stageNodes(tree).map((s) => (
        // Named as the configuration table heads the stage, after desktop's: its name, else its type.
        <StageBays
          key={s.id}
          title={partLabel(t, s)}
          bays={bays.filter((b) => b.stageId === s.id)}
          gaps={stagePlanGaps(tree, s.id as string)}
        />
      ))}
    </div>
  );
}

/** What the stage's recovery plan still needs, in the words of the stage's own properties. */
function PlanGaps({ gaps }: { gaps: StagePlanGaps }) {
  const { t } = useTranslation();
  const names = {
    type: t('prop.recoveryType'),
    dual: t('prop.dual'),
    drogue: t('prop.drogueDevice'),
    main: t('prop.mainDevice'),
  };
  const lines = [
    gaps.noDevices && t('bays.planNoDevices'),
    gaps.singleWithSeveral && t('bays.planSingle', names),
    gaps.noMain && t('bays.planNoMain', names),
    gaps.unassigned.length > 0 && t('bays.planUnassigned', { ...names, devices: gaps.unassigned.join(', ') }),
  ].filter((x): x is string => typeof x === 'string');
  if (!lines.length) return null;
  return (
    <ul className="space-y-1 text-xs text-warn-400">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function StageBays({ title, bays, gaps }: { title: string; bays: DesignBay[]; gaps: StagePlanGaps }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-3">
      <Disclosure
        as="h3"
        id={id}
        open={open}
        onToggle={() => setOpen((o) => !o)}
        label={title}
        className="flex w-full items-center gap-1.5 border-b border-line/10 pb-1 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted hover:text-ink"
        labelClassName=""
        glyphClassName="leading-none"
      />
      {open && <PlanGaps gaps={gaps} />}
      {open && bays.map((b) => <BayCard key={`${b.tubeId}:${b.role}`} bay={b} />)}
    </section>
  );
}

// A number box is followed by its unit; a box with none keeps the same room on its right, so every box in a column
// ends on one line.
const UNIT_GAP = 'mr-11';
const PICKER = `w-64 ${UNIT_GAP}`;

const RESULT_TONE: Record<TestResult, string> = {
  clean: 'text-ok-400',
  violent: 'text-warn-400',
  partial: 'text-warn-400',
  none: 'text-danger-400',
  pinsHeld: 'text-danger-400',
};

function BayCard({ bay }: { bay: DesignBay }) {
  const { t } = useTranslation();
  const u = useUnits();
  const tree = useWorkspaceStore((s) => s.tree);
  const applyTreeAction = useWorkspaceStore((s) => s.applyTreeAction);
  const update = (patch: Partial<BayRecord>) => applyTreeAction((tr) => updateBay(tr, bay.tubeId, bay.role, patch));
  const { record, drawn } = bay;
  const settings = effectiveBay(bay);
  const pins = settings.pins;
  const charges = bayCharges(tree, bay);
  const wirable = useMemo(() => altimeters(tree), [tree]);
  const chargeChoices = useChargeChoices();
  // A backup slot lists backup parts only.
  const backupChoices = backupOnly(chargeChoices, charges.backupId);
  const pick = (backup: boolean, id: string) =>
    applyTreeAction((tr) => pickBayCharge(tr, bay.tubeId, bay.role, backup, id || null));
  const wire = (backup: boolean, id: string) =>
    applyTreeAction((tr) => withChargeAltimeter(tr, bay.tubeId, bay.role, backup, id || null));
  const suggestion = suggestedCharge(settings.boreM, settings.lengthM, settings.pressurePa, pins);
  const force = (n: number) => u.fmtSym('force', n);
  const flownFrom = record.flownTestId ? record.tests.find((x) => x.id === record.flownTestId) : undefined;

  /** Starts from the pins in effect, not the record's. */
  const setPins = (change: Partial<BayPins>) => {
    const base: BayPins = { count: pins.count, size: pins.size, forceN: pins.forceN };
    update({ pins: { ...base, ...change } });
  };
  const noPins = pins.count === 0;
  /** A size picked for a bay with no pins gives it one pin, so the choice holds. */
  const setPinSize = (size: PinSize | 'measured' | 'none') => {
    if (size === 'none') return setPins({ count: 0 });
    const count = noPins ? 1 : pins.count;
    setPins(size === 'measured' ? { count, size: null } : { count, size, forceN: PIN_STRENGTH_N[size] });
  };
  const title = t('bays.title', {
    role: t(`charges.role_${bay.role}`),
    tube: bay.tubeName || t('ejectionBay.unnamedTube'),
  });

  return (
    <CardGroup title={title} region>
      {bay.devices.length > 0 && (
        <p className="text-[11px] text-ink-faint">{t('bays.devices', { devices: bay.devices.join(', ') })}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-ink-muted">{t('bays.settings')}</h3>
          <QNum
            label={t('ejectionTool.bore')}
            field="bayBore"
            kind="length"
            u={u}
            {...EJECTION_FIELD_LIMITS.bore}
            placeholderSi={drawn.boreM}
            commitOnBlur
            value={record.boreM ?? null}
            onChange={(v) => update({ boreM: v ?? undefined })}
          />
          <QNum
            label={t('ejectionTool.length')}
            hint={t(drawn.wholeTube ? 'ejectionBay.wholeTube' : 'bays.lengthHint')}
            field="bayLength"
            kind="length"
            u={u}
            {...EJECTION_FIELD_LIMITS.length}
            placeholderSi={drawn.lengthM}
            commitOnBlur
            value={record.lengthM ?? null}
            onChange={(v) => update({ lengthM: v ?? undefined })}
          />
          <QNum
            label={t('ejectionTool.pressure')}
            field="bayPressure"
            kind="pressure"
            u={u}
            {...EJECTION_FIELD_LIMITS.pressure}
            placeholderSi={DEFAULT_BAY_PRESSURE_PA}
            commitOnBlur
            value={record.pressurePa ?? null}
            onChange={(v) => update({ pressurePa: v ?? undefined })}
          />
          <NumberRow
            label={t('ejectionTool.pinCount')}
            unit={<span aria-hidden />}
            {...EJECTION_FIELD_LIMITS.pinCount}
            commitOnBlur
            value={pins.count}
            onChange={(v) => setPins({ count: v == null ? 0 : Math.round(v) })}
          />
          <SelectRow<PinSize | 'measured' | 'none'>
            label={t('bays.pinSize')}
            value={noPins ? 'none' : (pins.size ?? 'measured')}
            onChange={setPinSize}
            width={`w-32 ${UNIT_GAP}`}
          >
            <option value="none">{t('bays.pinSizeNone')}</option>
            {PIN_SIZES.map((z) => (
              <option key={z} value={z}>{`#${z}`}</option>
            ))}
            <option value="measured">{t('bays.pinMeasured')}</option>
          </SelectRow>
          {!noPins && (
            <QNum
              label={t('ejectionTool.pinForce')}
              field="bayPinForce"
              digits={1}
              kind="force"
              u={u}
              {...EJECTION_FIELD_LIMITS.pinForce}
              commitOnBlur
              value={pins.forceN}
              onChange={(v) => v != null && setPins({ forceN: v, size: null })}
            />
          )}
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] text-ink-faint">{pinsText(pins, settings.pinSource, t, force)}</p>
            {record.pins && (
              <button type="button" onClick={() => update({ pins: undefined })} className={smallButton('sm', 'soft')}>
                {t('bays.resetPins')}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-ink-muted">{t('bays.estimate')}</h3>
          <EjectionFigures
            boreM={settings.boreM}
            lengthM={settings.lengthM}
            pressurePa={settings.pressurePa}
            pinCount={pins.count > 0 ? pins.count : null}
            pinForceN={pins.count > 0 ? pins.forceN : null}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-ink-muted">{t(`ejectionBay.saved_${bay.role}`)}</h3>
          <PartSelect
            width={PICKER}
            label={t('ejectionBay.primary')}
            value={charges.primaryId}
            options={chargeChoices}
            onChange={(id) => pick(false, id)}
          />
          <QNum
            label={t('ejectionBay.powderPrimary')}
            field="chargePrimary"
            kind="mass"
            u={u}
            {...EJECTION_FIELD_LIMITS.charge}
            commitOnBlur
            value={charges.primaryKg}
            onChange={(v) => update({ primaryKg: v ?? undefined, flownTestId: undefined })}
          />
          <PartSelect
            width={PICKER}
            label={t('ejectionBay.wiredPrimary')}
            value={charges.primaryAltimeterId}
            options={wirable}
            disabled={!charges.primaryCharge}
            onChange={(id) => wire(false, id)}
          />
          <PartSelect
            width={PICKER}
            label={t('ejectionBay.backup')}
            value={charges.backupId}
            options={
              charges.primaryId === MOTOR_CHOICE ? backupChoices.filter((c) => c.id !== MOTOR_CHOICE) : backupChoices
            }
            onChange={(id) => pick(true, id)}
          />
          <QNum
            label={t('ejectionBay.powderBackup')}
            hint={t('ejectionBay.backupHint', { factor: fmtNum(BACKUP_FACTOR, 1) })}
            field="chargeBackup"
            kind="mass"
            u={u}
            {...EJECTION_FIELD_LIMITS.charge}
            commitOnBlur
            value={charges.backupKg}
            onChange={(v) => update({ backupKg: v ?? undefined })}
          />
          <PartSelect
            width={PICKER}
            label={t('ejectionBay.wiredBackup')}
            value={charges.backupAltimeterId}
            options={backupOnly(wirable, charges.backupAltimeterId)}
            disabled={!charges.backupCharge}
            onChange={(id) => wire(true, id)}
          />
          {flownFrom && <p className="text-[11px] text-ink-faint">{t('bays.fromTest', { date: flownFrom.date })}</p>}
        </div>
      </div>

      <TestLog bay={bay} suggestion={charges.primaryKg ?? suggestion} pins={pins} update={update} />
    </CardGroup>
  );
}

function TestLog({
  bay,
  suggestion,
  pins,
  update,
}: {
  bay: DesignBay;
  suggestion: number | null;
  pins: BayPins;
  update: (patch: Partial<BayRecord>) => void;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const mass = useScopedUnit(unitScope('launch', 'testCharge'), 'mass');
  const [editing, setEditing] = useState<GroundTest | 'new' | null>(null);
  const { tests, flownTestId } = bay.record;
  const newestFirst = [...tests].sort((a, b) => b.date.localeCompare(a.date));

  const save = (entry: GroundTestEntry) => {
    if (editing === 'new') {
      const pinsIn = pins.count > 0 ? { count: pins.count, size: pins.size, forceN: pins.forceN } : null;
      update({ tests: [...tests, { id: uuid(), ...entry, pins: pinsIn }] });
      return;
    }
    if (!editing) return;
    const id = editing.id;
    // A flown test whose charge is corrected is no longer the figure the bay flies.
    const dropsFlown = flownTestId === id && entry.chargeKg !== editing.chargeKg;
    update({
      tests: tests.map((x) => (x.id === id ? { ...x, ...entry } : x)),
      ...(dropsFlown ? { flownTestId: undefined } : {}),
    });
  };
  const remove = async (id: string) => {
    if (!(await confirmDelete(t('bays.deleteTestConfirm')))) return;
    update({ tests: tests.filter((x) => x.id !== id), ...(flownTestId === id ? { flownTestId: undefined } : {}) });
  };
  const pinLabel = (p: BayPins | null) =>
    !p || p.count === 0 ? t('bays.noPins') : `${p.count} × ${pinText(p, (n) => u.fmtSym('force', n))}`;

  return (
    <div className="space-y-2 border-t border-line/5 pt-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold text-ink-muted">{t('bays.tests')}</h3>
        <button type="button" onClick={() => setEditing('new')} className={smallButton('sm', 'ink', 'shrink-0')}>
          {t('bays.logTest')}
        </button>
      </div>
      {newestFirst.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[11px] text-ink-muted">
                <th scope="col" className="py-1 pr-2 font-medium">
                  {t('bays.date')}
                </th>
                <th scope="col" className="py-1 pr-2 text-right font-medium">
                  {t('bays.charge')} {mass.chip(t('bays.charge'))}
                </th>
                <th scope="col" className="py-1 pr-2 font-medium">
                  {t('ejectionTool.pins')}
                </th>
                <th scope="col" className="py-1 pr-2 font-medium">
                  {t('bays.result')}
                </th>
                <th scope="col" className="py-1 pr-2 font-medium">
                  {t('bays.notes')}
                </th>
                <th scope="col" className="py-1">
                  <span className="sr-only">{t('bays.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {newestFirst.map((x) => (
                <tr key={x.id} className="border-t border-line/5 align-top">
                  <td className="py-1 pr-2 tabular-nums text-ink">{x.date}</td>
                  <td className="py-1 pr-2 text-right tabular-nums text-ink">{mass.fmt(x.chargeKg, 2)}</td>
                  <td className="py-1 pr-2 text-ink-soft">{pinLabel(x.pins)}</td>
                  <td className={`py-1 pr-2 font-medium ${RESULT_TONE[x.result]}`}>{t(`bays.result_${x.result}`)}</td>
                  <td className="py-1 pr-2 text-ink-soft">{x.notes || NO_VALUE}</td>
                  <td className="flex justify-end gap-1 py-1">
                    {flownTestId === x.id ? (
                      <span className="whitespace-nowrap text-[11px] text-ok-400">{t('bays.flying')}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            primaryKg: x.chargeKg,
                            backupKg: suggestedBackup(x.chargeKg),
                            flownTestId: x.id,
                          })
                        }
                        aria-label={t('bays.flyThisOn', { date: x.date })}
                        className={smallButton('sm', 'soft', 'whitespace-nowrap')}
                      >
                        {t('bays.flyThis')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(x)}
                      aria-label={t('bays.editTestOn', { date: x.date })}
                      className={smallButton('sm', 'soft')}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(x.id)}
                      aria-label={t('bays.deleteTestOn', { date: x.date })}
                      className={smallButton('sm', 'soft')}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[11px] text-ink-faint">{t('bays.noTests')}</p>
      )}

      {editing && (
        // Keyed, so each opening starts from its own test.
        <GroundTestDialog
          key={editing === 'new' ? 'new' : editing.id}
          test={editing === 'new' ? null : editing}
          chargeKg={suggestion}
          pinsText={editing === 'new' ? pinLabel(pins.count > 0 ? pins : null) : pinLabel(editing.pins)}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
