import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUnits } from '../../prefs/useUnits';
import { localToday } from '../../services/app/localDate';
import { EJECTION_FIELD_LIMITS } from '../../services/flight/ejectionCharge';
import { TEST_RESULTS, type GroundTest, type TestResult } from '../../services/flight/recoveryBays';
import { Dialog } from '../common/Dialog';
import { DialogActions, DialogButton } from '../common/DialogButton';
import { FieldLabel } from '../common/FieldMark';
import { SelectRow } from '../common/SelectRow';
import { QNum } from '../sim/QNum';

const INPUT =
  'rounded-md bg-raised px-2 py-1 text-sm text-ink-strong ring-1 ring-line/10 focus:outline-none focus:ring-accent-500';

/** What the dialog sets on a ground test; its pins are the bay's when it was logged. */
export type GroundTestEntry = Pick<GroundTest, 'date' | 'chargeKg' | 'result' | 'notes'>;

/**
 * One ground test, a new one or a logged one being corrected. A new test starts from today and the bay's charge;
 * `pinsText` says which pins it is logged with.
 */
export function GroundTestDialog({
  test,
  chargeKg: startKg,
  pinsText,
  onSave,
  onClose,
}: {
  /** The logged test to edit, or null for a new one. */
  test: GroundTest | null;
  /** The charge a new test starts from. */
  chargeKg: number | null;
  pinsText: string;
  onSave: (entry: GroundTestEntry) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const [date, setDate] = useState(() => test?.date ?? localToday());
  const [chargeKg, setChargeKg] = useState<number | null>(test?.chargeKg ?? startKg);
  const [result, setResult] = useState<TestResult>(test?.result ?? 'clean');
  const [notes, setNotes] = useState(test?.notes ?? '');
  const ready = chargeKg != null && date !== '';

  return (
    <Dialog
      id="groundTest"
      title={t(test ? 'bays.editTest' : 'bays.logTest')}
      onClose={onClose}
      size="md"
      layout="pad"
      expandable={false}
    >
      <div className="space-y-2">
        <label className="flex items-center justify-between gap-3">
          <FieldLabel text={t('bays.date')} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`w-40 ${INPUT}`} />
        </label>
        <QNum
          label={t('bays.charge')}
          field="testCharge"
          kind="mass"
          u={u}
          {...EJECTION_FIELD_LIMITS.charge}
          required
          missing={chargeKg == null}
          value={chargeKg}
          onChange={setChargeKg}
        />
        <SelectRow<TestResult> label={t('bays.result')} value={result} onChange={setResult} width="w-48">
          {TEST_RESULTS.map((r) => (
            <option key={r} value={r}>
              {t(`bays.result_${r}`)}
            </option>
          ))}
        </SelectRow>
        <label className="block">
          <FieldLabel text={t('bays.notes')} />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('bays.notesPlaceholder')}
            className={`mt-1 w-full ${INPUT}`}
          />
        </label>
        <p className="text-[11px] text-ink-faint">{t('bays.testPins', { pins: pinsText })}</p>
      </div>
      <DialogActions>
        <DialogButton onClick={onClose} variant="secondary">
          {t('common.cancel')}
        </DialogButton>
        <DialogButton
          variant="primary"
          disabled={!ready}
          onClick={() => {
            if (chargeKg == null || !date) return;
            onSave({ date, chargeKg, result, notes: notes.trim() });
            onClose();
          }}
        >
          {t(test ? 'common.save' : 'bays.log')}
        </DialogButton>
      </DialogActions>
    </Dialog>
  );
}
