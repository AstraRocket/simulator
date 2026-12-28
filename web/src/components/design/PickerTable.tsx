import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Component } from '../../services/parts/componentDb';
import type { ComponentQuery, Ranked, SortKey } from '../../services/parts/componentFilter';
import { SortHeader } from '../common/SortHeader';

import { sameName } from '../../services/app/names';
import { fitWidths, remOfWidthClass, type ColumnNeed } from './pickerWidths';
export interface CurrentPart {
  manufacturer?: string;
  partNo?: string;
}

const sameText = (a: string | undefined, b: string | undefined): boolean => a != null && b != null && sameName(a, b);

/** Part numbers are unique only within a manufacturer, so both must match. */
function isCurrent(part: Pick<Component, 'mfr' | 'partNo'>, current: CurrentPart | undefined): boolean {
  return current != null && sameText(part.partNo, current.partNo) && sameText(part.mfr, current.manufacturer);
}

export interface Col {
  key: string;
  head: string;
  sort?: SortKey;
  num?: boolean;
  /**
   * Required on every column but the slack one: with `table-layout: auto` columns jump on every keystroke.
   * It is the resting width; a wider dialog widens the column up to its longest entry (see useGrowingWidths).
   */
  w?: string;
  hide?: string;
  cell: (r: Ranked<Component>) => string;
  title?: (r: Ranked<Component>) => string;
  render?: (r: Ranked<Component>) => ReactNode;
  headSrOnly?: boolean;
}

/** Room the slack column keeps before the others grow into it. */
const SLACK_MIN_REM = 10;
/** No column shrinks below this when the dialog is too narrow for the resting widths. */
const FLOOR_REM = 4;
/** No column grows past this, so one long name cannot crowd out the rest. */
const CAP_REM = 24;
/** The longest entries by character count; with a proportional font the widest is among them. */
const SAMPLES = 12;
/** `px-2` on both sides, plus a pixel for rounding. */
const CELL_PAD_PX = 17;
/** The sort arrow beside an active header. */
const ARROW_PX = 14;

/** A computed CSS length in px, or `fallback` for a keyword such as `normal`. */
function cssPx(value: string, fallback: number): number {
  const px = parseFloat(value);
  return Number.isFinite(px) ? px : fallback;
}

function longest(texts: string[]): string[] {
  return [...new Set(texts)].sort((a, b) => b.length - a.length).slice(0, SAMPLES);
}

/**
 * Pixel widths for the fixed columns once the table can be measured: each grows from its resting
 * width toward what its longest entry and header need, out of the room the box has past the minimums,
 * or shrinks toward FLOOR_REM when the box is narrower than the resting widths.
 * `rows` is every row of the list, not the matches, so typing in the search does not move a column.
 */
function useGrowingWidths(
  cols: Col[],
  rows: Ranked<Component>[],
): [RefObject<HTMLTableElement | null>, Record<string, number> | null] {
  const tableRef = useRef<HTMLTableElement>(null);
  const [widths, setWidths] = useState<Record<string, number> | null>(null);
  const samples = useMemo(() => cols.map((c) => (c.w ? longest(rows.map((r) => c.cell(r))) : [])), [cols, rows]);

  useEffect(() => {
    const table = tableRef.current;
    const box = table?.parentElement;
    if (!table || !box || typeof ResizeObserver === 'undefined') return;
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;
    const measure = (text: string, font: string) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    };
    const fit = () => {
      const heads = [...table.querySelectorAll<HTMLTableCellElement>('thead th')];
      const rootPx = cssPx(getComputedStyle(document.documentElement).fontSize, 16);
      const cellFont = getComputedStyle(table).font;
      const needs: ColumnNeed[] = [];
      let slackShown = false;
      cols.forEach((c, i) => {
        const th = heads[i];
        if (!th || th.getClientRects().length === 0) return; // hidden at this breakpoint
        const rem = remOfWidthClass(c.w);
        if (rem == null) {
          slackShown = true;
          return;
        }
        const headStyle = getComputedStyle(th);
        const tracking = cssPx(headStyle.letterSpacing, 0); // `normal` reads as none
        const head = c.headSrOnly
          ? 0
          : c.sort
            ? // A sort button's text is not uppercased: the button reset sets `text-transform: none`.
              measure(c.head, headStyle.font) + tracking * c.head.length + ARROW_PX
            : measure(c.head.toUpperCase(), headStyle.font) + tracking * c.head.length;
        // Bold or medium cells (the part number, the current row) run a little wider than the table font.
        const cell = Math.max(0, ...(samples[i] ?? []).map((text) => measure(text, cellFont))) * 1.06;
        const min = rem * rootPx;
        needs.push({ key: c.key, min, cap: Math.min(Math.max(head, cell) + CELL_PAD_PX, CAP_REM * rootPx) });
      });
      setWidths(fitWidths(needs, box.clientWidth, slackShown ? SLACK_MIN_REM * rootPx : 0, FLOOR_REM * rootPx));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    fit();
    return () => ro.disconnect();
  }, [cols, samples]);

  return [tableRef, widths];
}

export function PickerTable({
  cols,
  shown,
  all,
  q,
  set,
  current,
  onApply,
}: {
  cols: Col[];
  shown: Ranked<Component>[];
  /** Every row the list can show, which the column widths are measured from. */
  all: Ranked<Component>[];
  q: ComponentQuery;
  set: (patch: Partial<ComponentQuery>) => void;
  current: CurrentPart | undefined;
  onApply: (p: Component) => void;
}) {
  const { t } = useTranslation();
  const [tableRef, widths] = useGrowingWidths(cols, all);
  const sortBy = (key: SortKey) => set(key === q.sort ? { dir: q.dir === 1 ? -1 : 1 } : { sort: key, dir: 1 });

  // `table-fixed`: see Col.w.
  return (
    <table ref={tableRef} className="w-full table-fixed border-collapse text-sm">
      <thead className="sticky top-0 z-10 bg-surface text-[11px] uppercase tracking-wide text-ink-muted">
        <tr>
          {cols.map((c) => (
            <SortHeader
              key={c.key}
              style={widths?.[c.key] != null ? { width: widths[c.key] } : undefined}
              className={`border-b border-line/10 px-2 py-2 font-medium ${c.num ? 'text-right' : 'text-left'} ${c.w ?? ''} ${c.hide ?? ''}`}
              active={c.sort === q.sort}
              dir={q.dir === 1 ? 1 : -1}
              onSort={c.sort ? () => c.sort && sortBy(c.sort) : undefined}
            >
              {c.headSrOnly && !c.sort ? <span className="sr-only">{c.head}</span> : c.head}
            </SortHeader>
          ))}
        </tr>
      </thead>
      <tbody>
        {shown.map((r, i) => (
          <tr
            key={r.part.id ?? `${r.part.mfr}:${r.part.partNo}:${i}`}
            // Pointer only; the part-number button is the keyboard target. A button row would swallow delete.
            onClick={() => onApply(r.part)}
            aria-current={isCurrent(r.part, current) ? 'true' : undefined}
            className={`cursor-pointer border-b border-line/5 hover:bg-raised focus-within:bg-raised ${
              isCurrent(r.part, current) ? 'bg-raised font-semibold text-accent-300' : 'text-ink-soft'
            }`}
          >
            {cols.map((c) => (
              <td
                key={c.key}
                title={c.title?.(r) || undefined}
                className={`truncate px-2 py-1.5 ${c.num ? 'text-right tabular-nums' : ''} ${
                  c.key === 'partNo' ? 'font-medium text-ink-strong' : ''
                } ${c.key === 'notes' || c.key === 'material' ? 'text-ink-faint' : ''} ${c.hide ?? ''}`}
              >
                {c.key === 'partNo' ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation(); // the row's own click would apply it twice
                      onApply(r.part);
                    }}
                    aria-current={isCurrent(r.part, current) ? 'true' : undefined}
                    className="max-w-full truncate text-left focus:outline-none focus-visible:underline"
                  >
                    {c.cell(r)}
                  </button>
                ) : c.render ? (
                  c.render(r)
                ) : (
                  c.cell(r)
                )}
              </td>
            ))}
          </tr>
        ))}
        {shown.length === 0 && (
          <tr>
            <td colSpan={cols.length} className="px-3 py-8 text-center text-sm text-ink-faint">
              {t('picker.noResults')}
              {q.fitsOnly && <div className="mt-1 text-xs text-ink-dim">{t('picker.fitsHint')}</div>}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
