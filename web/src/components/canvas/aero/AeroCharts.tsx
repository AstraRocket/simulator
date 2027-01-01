import { memo, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtNum, tickDigits } from '../../../i18n/format';
import { lerpAt } from '../../../services/flight/interpolate';
import {
  buildLinePath,
  chartDomain,
  machTicks,
  nearestSampleIndex,
  stackedBands,
  type ChartSeries as Series,
} from './aeroTables';
import { useElementResize } from '../../common/useElementResize';
import { token } from '../../common/colorTokens';
import { YGridRows } from '../../common/chartAxes';
import { crosshairReadout, machSeriesSummary } from '../charts/chartSummary';
import { CrosshairLine } from '../charts/FlightChartHover';

const PAD_L = 46,
  PAD_R = 14,
  PAD_T = 10,
  PAD_B = 20,
  CHART_H = 168;

interface ChartGeom {
  w: number;
  h: number;
  yMin: number;
  yMax: number;
  X: (m: number) => number;
  invX: (x: number) => number;
  Y: (v: number) => number;
}

const chartGeom = (w: number, h: number, machMin: number, machMax: number, yMin: number, yMax: number): ChartGeom => {
  const iw = w - PAD_L - PAD_R,
    ih = h - PAD_T - PAD_B;
  const span = machMax - machMin || 1;
  return {
    w,
    h,
    yMin,
    yMax,
    X: (m: number) => PAD_L + ((m - machMin) / span) * iw,
    invX: (x: number) => machMin + ((x - PAD_L) / iw) * span,
    Y: (v: number) => PAD_T + (1 - (v - yMin) / (yMax - yMin)) * ih,
  };
};

/** Every pointer move re-renders every card, so the paths live in memoized `ChartBody`, whose props exclude the hover. */
export function ChartCard({
  title,
  note,
  right,
  machs,
  machMin,
  machMax,
  series,
  stacked,
  unit,
  digits,
  hoverM,
  setHoverM,
  tall = false,
}: {
  title: string;
  note?: string;
  right?: React.ReactNode;
  machs: number[];
  machMin: number;
  machMax: number;
  series: Series[];
  stacked?: boolean;
  unit: string;
  digits: number;
  hoverM: number | null;
  setHoverM: (m: number | null | ((prev: number | null) => number | null)) => void;
  /** Grows to its share of a flex column instead of a set height. */
  tall?: boolean;
}) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const [{ w, hostH }, setSize] = useState({ w: 520, hostH: CHART_H });
  useElementResize(hostRef, (r) => setSize({ w: Math.max(240, r.width), hostH: r.height }));
  const h = tall ? Math.max(CHART_H, hostH) : CHART_H;

  // Only key steps set it: pointer moves would announce every mouse sample.
  const [keyM, setKeyM] = useState<number | null>(null);

  const onCrosshairKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!machs.length) return;
    const cur = hoverM ?? machs[0]!;
    let i = nearestSampleIndex(machs, cur);
    const jump = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight') i = Math.min(machs.length - 1, i + jump);
    else if (e.key === 'ArrowLeft') i = Math.max(0, i - jump);
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = machs.length - 1;
    else if (e.key === 'Escape') {
      // A second Escape falls through to the window (leaves maximized layout).
      if (hoverM != null) e.preventDefault();
      setHoverM(null);
      setKeyM(null);
      return;
    } else return;
    e.preventDefault();
    setHoverM(machs[i]!);
    setKeyM(machs[i]!);
  };

  const announcement =
    keyM == null
      ? ''
      : crosshairReadout(
          t('aero.crosshairAt', { mach: fmtNum(keyM, 2) }),
          series.map((se) => ({ label: se.name, value: lerpAt(machs, se.values, keyM), digits, unit })),
        );

  const { yMin, yMax } = useMemo(() => chartDomain(series, machs, !!stacked), [series, machs, stacked]);
  const geom = useMemo(() => chartGeom(w, h, machMin, machMax, yMin, yMax), [w, h, machMin, machMax, yMin, yMax]);
  const summary = useMemo(
    () => machSeriesSummary(t, title, unit, digits, machs, series),
    [t, title, unit, digits, machs, series],
  );

  const onMove = (e: React.PointerEvent) => {
    const host = hostRef.current;
    if (!host) return;
    const x = e.clientX - host.getBoundingClientRect().left;
    setHoverM(Math.max(machMin, Math.min(machMax, geom.invX(x))));
  };

  return (
    <div className={`rounded-lg bg-raised/40 ring-1 ring-line/10 ${tall ? 'flex flex-[1_0_auto] flex-col' : ''}`}>
      <div className="flex items-center gap-2 px-2 pt-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{title}</span>
        {right && <span className="ml-auto">{right}</span>}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 px-2 pb-1 pt-1">
        {series.map((se, li) => {
          const val = hoverM != null ? lerpAt(machs, se.values, hoverM) : null;
          return (
            <span key={li} className="inline-flex items-center gap-1 text-[10px] text-ink-soft">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: se.color }} />
              {se.name}
              {val != null && (
                <span className="tabular-nums text-ink-muted">
                  · {fmtNum(val, digits)}
                  {unit && ` ${unit}`}
                </span>
              )}
            </span>
          );
        })}
      </div>
      <div // eslint-disable-line jsx-a11y-x/no-noninteractive-element-interactions -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
        ref={hostRef}
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a focusable crosshair: the arrows move it, and the group names it without claiming a widget role it does not fit
        tabIndex={0}
        role="group"
        aria-label={t('aero.crosshairHint')}
        className={`focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-inset focus-visible:outline-none ${tall ? 'relative min-h-[168px] flex-1' : ''}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverM(null)}
        onFocus={() => setHoverM((m) => m ?? machs[Math.floor(machs.length / 2)] ?? null)}
        onBlur={() => {
          setHoverM(null);
          setKeyM(null);
        }}
        onKeyDown={onCrosshairKey}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height={h}
          // Out of the flow, or its own height would hold the host open when the window shrinks.
          className={tall ? 'absolute inset-0' : 'block'}
          role="img"
          aria-label={summary}
        >
          <ChartBody geom={geom} machs={machs} machMax={machMax} series={series} stacked={!!stacked} digits={digits} />
          {hoverM != null && <CrosshairLine x={geom.X(hoverM)} top={PAD_T} bottom={h - PAD_B} />}
        </svg>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {note && <p className="px-2 pb-1.5 text-[9px] text-ink-faint">{note}</p>}
    </div>
  );
}

/** Halves, or quarters with the height for them. */
const gridValues = (yMin: number, yMax: number, h: number): number[] => {
  const n = h > 1.4 * CHART_H ? 4 : 2;
  return Array.from({ length: n + 1 }, (_, i) => yMin + (yMax - yMin) * (i / n));
};

const ChartBody = memo(function ChartBody({
  geom,
  machs,
  machMax,
  series,
  stacked,
  digits,
}: {
  geom: ChartGeom;
  machs: number[];
  machMax: number;
  series: Series[];
  stacked: boolean;
  digits: number;
}) {
  const { w, h, yMin, yMax, X, Y } = geom;
  const { bands, paths } = useMemo(
    () => ({
      bands: stacked ? stackedBands(series, machs, X, Y) : [],
      paths: stacked ? [] : series.map((se) => buildLinePath(machs, se.values, X, Y)),
    }),
    [series, machs, stacked, X, Y],
  );
  // A sweep to M1 is ticked in fifths, which would all print as "0" with no decimal.
  const machDecimals = machMax <= 1 ? 1 : 0;
  const xTicks = useMemo(() => machTicks(machs[0] ?? 0.05, machMax), [machs, machMax]);
  return (
    <>
      <YGridRows
        values={gridValues(yMin, yMax, h)}
        Y={Y}
        x1={PAD_L}
        x2={w - PAD_R}
        label={(yv) => fmtNum(yv, digits)}
      />
      {stacked
        ? bands.map((b, i) => (
            <path
              key={i}
              d={b.d}
              fill={b.fill}
              fillOpacity={0.85}
              stroke={token('surface')}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))
        : series.map((se, i) => (
            <path
              key={i}
              d={paths[i]}
              fill="none"
              stroke={se.color}
              strokeWidth={1.75}
              vectorEffect="non-scaling-stroke"
            />
          ))}
      {xTicks.map((m, i) => (
        <text key={i} x={X(m)} y={h - 5} textAnchor="middle" className="fill-ink-faint text-[9px] tabular-nums">
          {/* The first tick is 0.05, which one decimal would round to 0.1. */}
          {i === 0 ? `M ${fmtNum(m, tickDigits(m, machDecimals))}` : fmtNum(m, tickDigits(m, machDecimals))}
        </text>
      ))}
    </>
  );
});
