import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../state/useSettings';
import { useUnits } from '../../prefs/useUnits';
import { Dialog } from '../common/Dialog';
import {
  CSV_SEPARATORS,
  flightColumns,
  startsFormula,
  usableCommentChar,
  type CsvFormat,
  type FlightColumn,
} from '../../services/flight/flightColumns';
import { useWorkspaceStore, selectDesignName } from '../../state/store';
import { flightDataCsv, CSV_MIME } from '../../services/exports/csvExport';
import { exportFilename } from '../../services/files/saveFile';
import { download } from '../../services/files/saveFile';
import type { FlightResult } from '../../engine/types';
import { stageLabel } from '../../i18n/format';
import { Check } from '../common/Check';
import { useModelFlights } from '../canvas/useModelFlights';
import { NumberInput } from '../common/NumberInput';
import { DialogButton } from '../common/DialogButton';

const box = 'rounded-lg bg-surface/60 p-3 ring-1 ring-line/10';
const label = 'mb-2 text-[10px] font-semibold uppercase tracking-wide text-ink-muted';
const field = 'rounded-md bg-raised px-2 py-1 text-xs text-ink-strong ring-1 ring-line/10';

export function FlightCsvDialog({
  simId,
  result: own,
  simName,
  onClose,
}: {
  /** Whose flight it is, to write its other shown aerodynamic models' too. */
  simId?: string;
  result: FlightResult;
  simName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const flown = useModelFlights(simId, own);
  const models = flown && [{ name: flown.own, result: own }, ...flown.others];
  // The models the Results view shows go in one file; one alone needs no Model column.
  const model = models?.length === 1 ? models[0] : undefined;
  const flights = useMemo(() => [own, ...(flown?.others ?? []).map((m) => m.result)], [flown, own]);
  const designName = useWorkspaceStore(selectDesignName);
  const { settings, updateSection } = useSettings();
  // A stored two-character backslash-t means the tab character.
  const saved =
    settings.flightCsv.separator === '\\t' ? { ...settings.flightCsv, separator: '\t' } : settings.flightCsv;

  // A stage may stay on under one model and not another.
  const branches = flights.map((f) => f.branches ?? []).reduce((a, b) => (b.length > a.length ? b : a));
  const [branchIndex, setBranchIndex] = useState(0);
  const columns = useMemo(() => {
    const all = flights.flatMap((f) => flightColumns(f, branchIndex));
    return all.filter((c, i) => all.findIndex((x) => x.key === c.key) === i);
  }, [flights, branchIndex]);

  const available = new Set(columns.map((c) => c.key));
  const chosen = saved.columns.filter((k) => available.has(k));

  const patch = (p: Partial<typeof saved>) => updateSection('flightCsv', p);
  const toggle = (key: string) =>
    patch({ columns: chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key] });

  const name = (c: FlightColumn) => (c.labelKey ? t(c.labelKey) : (c.label ?? c.key));
  const unit = (c: FlightColumn) => (c.quantity ? u.sym(c.quantity) : (c.unit ?? ''));

  const onExport = () => {
    const opts = { ...saved, columns: chosen, branchIndex, columnName: name };
    const csv =
      models && !model
        ? models
            .filter((m) => branchIndex === 0 || m.result.branches?.[branchIndex])
            .map((m) =>
              flightDataCsv(
                m.result,
                u.all,
                { ...opts, available: columns, model: { head: t('csv.head.model'), name: m.name } },
                `${simName} · ${m.name}`,
              ),
            )
            .join('')
        : flightDataCsv(flights[0]!, u.all, opts, model ? `${simName} · ${model.name}` : simName);
    download(exportFilename([designName, simName, model?.name, 'flight-data'], 'csv'), csv, CSV_MIME);
    onClose();
  };

  return (
    <Dialog
      id="flightCsv"
      title={t('csv.title')}
      onClose={onClose}
      size="3xl"
      layout="fill"
      footer={
        <div className="flex justify-end gap-2 p-3">
          <DialogButton size="sm" onClick={onClose}>
            {t('common.close')}
          </DialogButton>
          <DialogButton variant="primary" size="sm" onClick={onExport} disabled={!chosen.length}>
            {t('csv.export')}
          </DialogButton>
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 gap-3 p-4 md:grid-cols-[1fr_260px]">
        <div className={`${box} flex min-h-0 flex-col`}>
          <div className={label}>{t('csv.variables')}</div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <table className="w-full text-xs">
              <tbody>
                {columns.map((c) => (
                  <tr key={c.key} className="border-b border-line/5">
                    <td className="w-8 py-1">
                      <input
                        type="checkbox"
                        checked={chosen.includes(c.key)}
                        onChange={() => toggle(c.key)}
                        aria-label={name(c)}
                        className="accent-accent-500"
                      />
                    </td>
                    <td className="py-1 text-ink">{name(c)}</td>
                    <td className="w-16 py-1 text-right text-ink-faint">{unit(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex items-center gap-2 border-t border-line/10 pt-2">
            <button className={field} onClick={() => patch({ columns: columns.map((c) => c.key) })}>
              {t('csv.selectAll')}
            </button>
            <button className={field} onClick={() => patch({ columns: [] })}>
              {t('csv.selectNone')}
            </button>
            <span className="text-[11px] text-ink-muted">
              {t('csv.count', { count: chosen.length, total: columns.length })}
            </span>
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <FormatBox saved={saved} patch={patch} />

          <div className={box}>
            <div className={label}>{t('csv.comments')}</div>
            <div className="space-y-2 text-xs text-ink-soft">
              {(
                [
                  ['simDescription', 'csv.simDescription'],
                  ['fieldDescriptions', 'csv.fieldDescriptions'],
                  ['flightEvents', 'csv.flightEvents'],
                ] as const
              ).map(([key, labelKey]) => (
                <Check
                  key={key}
                  className=""
                  checked={saved[key]}
                  onChange={(v) => patch({ [key]: v })}
                  label={t(labelKey)}
                />
              ))}
              <CommentCharField
                value={saved.commentChar}
                className={field}
                onChange={(commentChar) => patch({ commentChar })}
              />
            </div>
          </div>

          {branches.length > 1 && (
            <PickBox
              label={t('csv.stage')}
              value={String(branchIndex)}
              onChange={(v) => setBranchIndex(Number(v))}
              options={branches.map((b, i) => ({ value: String(i), name: stageLabel(t, i, b.name) }))}
            />
          )}
        </div>
      </div>
    </Dialog>
  );
}

function FormatBox({ saved, patch }: { saved: CsvFormat; patch: (p: Partial<CsvFormat>) => void }) {
  const { t } = useTranslation();
  return (
    <div className={box}>
      <div className={label}>{t('csv.format')}</div>
      <div className="space-y-2 text-xs text-ink-soft">
        <div className="flex items-center justify-between gap-2">
          <span>{t('csv.separator')}</span>
          <select
            className={field}
            aria-label={t('csv.separator')}
            value={saved.separator}
            onChange={(e) => patch({ separator: e.target.value })}
          >
            {CSV_SEPARATORS.map((sep) => (
              <option key={sep} value={sep}>
                {sep === '\t' ? t('csv.tab') : sep === ' ' ? t('csv.space') : sep}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>{t('csv.decimals')}</span>
          <NumberInput
            min={0}
            max={12}
            step={1}
            className={`${field} w-16 text-right`}
            ariaLabel={t('csv.decimals')}
            value={saved.decimals}
            onChange={(v) => v !== null && patch({ decimals: Math.floor(v) })}
          />
        </div>
        <Check
          className=""
          checked={saved.exponential}
          onChange={(v) => patch({ exponential: v })}
          label={t('csv.exponential')}
        />
      </div>
    </div>
  );
}

function PickBox({
  label: name,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; name: string }[];
}) {
  return (
    <div className={box}>
      <div className={label}>{name}</div>
      <select className={`${field} w-full`} aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function CommentCharField({
  value,
  className,
  onChange,
}: {
  value: string;
  className: string;
  onChange: (commentChar: string) => void;
}) {
  const { t } = useTranslation();
  // The "#" fallback waits for blur: written at once, Backspace then "%" would read "#%".
  const [draft, setDraft] = useState<string | null>(null);
  // A character that starts a formula is refused in the box: the old one stays and the note says why.
  const [formulaRefused, setFormulaRefused] = useState(false);
  const noteId = useId();
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span>{t('csv.commentChar')}</span>
        <input
          className={`${className} w-16`}
          aria-label={t('csv.commentChar')}
          aria-describedby={formulaRefused ? noteId : undefined}
          maxLength={1}
          value={draft ?? value}
          onChange={(e) => {
            const next = e.target.value;
            if (startsFormula(next)) {
              setFormulaRefused(true);
              setDraft(null);
              return;
            }
            if (next && !usableCommentChar(next)) return;
            setFormulaRefused(false);
            setDraft(next);
            if (next) onChange(next);
          }}
          onBlur={() => {
            if (draft === '') onChange('#');
            setDraft(null);
          }}
        />
      </div>
      {formulaRefused && (
        <p id={noteId} className="text-[11px] leading-snug text-warn-300">
          {t('csv.commentCharFormula')}
        </p>
      )}
    </>
  );
}
