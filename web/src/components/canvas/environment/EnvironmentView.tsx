import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtDegrees, useUnits, type FieldUnit } from '../../../prefs/useUnits';
import type { Quantity } from '../../../prefs/units';
import type { ResultFlight } from '../../../services/flight/simulations';
import { WeatherSourceLine } from '../../sim/WeatherSourceLine';
import { TermRow } from '../../common/TermRow';
import {
  environmentProfile,
  type EnvironmentQuantity,
  type ProfileLegs,
  type ProfilePoint,
} from '../../../services/flight/environmentProfile';
import { CALM_MS } from '../../../services/flight/flightWind';
import { formatLat, formatLon } from '../../../services/map/slippyMap';
import { fmtSig, fmtSiteTime, withUnit } from '../../../i18n/format';
import { NO_VALUE } from '../../../i18n/noValue';
import { degToRad, radToDeg, unitScope } from '../../../prefs/units';
import { siteAltitudeUnit } from '../../sim/launchSection';
import { norm360 } from '../../../services/flight/groundTrack';
import { FillArea, FillButtons } from '../../common/FillArea';
import { useElementResize } from '../../common/useElementResize';
import type { FillState } from '../../common/useFill';
import { polylinePath } from '../../common/svgPath';
import { LAxes, type PlotFrame } from '../../common/chartAxes';
import { LegendSwatch } from '../../sim/chartAxes';
import { token } from '../../common/colorTokens';

const QUANTITY: Record<EnvironmentQuantity, Quantity> = {
  windSpeed: 'windspeed',
  windDirection: 'angle',
  temperature: 'temperature',
  pressure: 'pressure',
  density: 'density',
  speedOfSound: 'velocity',
};

const CHARTS: EnvironmentQuantity[] = ['windSpeed', 'windDirection', 'temperature', 'pressure'];
const PAD: EnvironmentQuantity[] = ['temperature', 'pressure', 'density', 'speedOfSound', 'windSpeed', 'windDirection'];

/** Significant figures, not decimals: density reads 1.225 kg/m³ and 0.001225 g/cm³ alike. */
const sig4 = (fu: FieldUnit, si: number): string => withUnit(fmtSig(fu.toUi(si), 4), fu.sym);

export function EnvironmentView({ flight }: { flight: ResultFlight }) {
  const { t } = useTranslation();
  const env = useMemo(() => environmentProfile(flight.result.series), [flight.result.series]);
  return (
    <FillArea label={t('view.environment')} offered={env !== null}>
      {(filling) =>
        env ? (
          <EnvironmentPane flight={flight} env={env} filling={filling} />
        ) : (
          <div className="flex items-start gap-1 p-4">
            <p className="mr-auto text-sm text-ink-muted">{t('env.noData')}</p>
            {filling.fill !== 'none' && <FillButtons {...filling} />}
          </div>
        )
      }
    </FillArea>
  );
}

function EnvironmentPane({
  flight,
  env,
  filling,
}: {
  flight: ResultFlight;
  env: NonNullable<ReturnType<typeof environmentProfile>>;
  filling: FillState;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const filled = filling.fill !== 'none';
  const source = flight.launch.weatherSource;
  const validAt = source ? fmtSiteTime(source.validAt, source.timezone) : null;

  const unit = (q: EnvironmentQuantity) => u.plain(QUANTITY[q]);
  // The Apogee tile's unit, so the note and the profile heights read as it does.
  const dist = u.at(unitScope('sim', 'apogee'), 'distance');
  const show = (q: EnvironmentQuantity, si: number) => {
    if (q !== 'windDirection') return sig4(unit(q), si);
    return env.pad.windSpeed < CALM_MS ? NO_VALUE : fmtDegrees(u, compass(si));
  };

  return (
    <div
      role="region"
      aria-label={t('view.environment')}
      // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- the pane scrolls, and most of what it shows holds nothing focusable, so without a tab stop the keyboard cannot always scroll it
      tabIndex={0}
      className={`h-full overflow-auto p-2 ${filled ? 'flex flex-col gap-3' : 'space-y-3'}`}
    >
      <section className="rounded-xl bg-surface p-3 ring-1 ring-line/10">
        <div className="float-right ml-3 flex items-center gap-1">
          <FillButtons {...filling} />
        </div>
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-x-4 gap-y-1 text-xs">
          {validAt && <TermRow label={t('env.when')}>{validAt}</TermRow>}
          <TermRow label={t('env.latitude')}>{latText(flight.launch.latitudeDeg)}</TermRow>
          <TermRow label={t('env.longitude')}>{lonText(flight.launch.longitudeDeg)}</TermRow>
          <TermRow label={t('env.elevation')}>
            {siteAltitudeUnit(u).fmtSym(flight.launch.launchAltitudeM ?? 0, 0)}
          </TermRow>
          {PAD.map((q) => (
            <TermRow key={q} label={t(`env.q.${q}`)}>
              {show(q, env.pad[q])}
            </TermRow>
          ))}
        </dl>
        {flight.launch.weatherSource && (
          <div className="mt-2">
            <WeatherSourceLine launch={flight.launch} summary={false} />
          </div>
        )}
      </section>
      <p className="text-xs text-ink-muted">{t('env.note', { apogee: sig4(dist, env.apogee) })}</p>
      <div className={`grid gap-3 md:grid-cols-2 ${filled ? 'md:min-h-[30rem] md:flex-1 md:auto-rows-fr' : ''}`}>
        {CHARTS.map((q) => (
          <ProfileChart
            key={q}
            title={t(`env.q.${q}`)}
            legs={env.profiles[q]}
            apogee={env.apogee}
            x={q === 'windDirection' ? directionAxis(unit(q)) : unitAxis(unit(q))}
            xSym={unit(q).sym}
            y={dist}
            ascentLabel={t('env.ascent')}
            descentLabel={t('env.descent')}
            filled={filled}
          />
        ))}
      </div>
    </div>
  );
}

const latText = (v: number | null) => (v == null ? NO_VALUE : formatLat(v));
const lonText = (v: number | null) => (v == null ? NO_VALUE : formatLon(v));

const compass = (rad: number) => norm360(radToDeg(rad));

interface XAxis {
  coord: (si: number) => number;
  label: (c: number) => string;
  range?: [number, number];
  wrap?: number;
}

const directionAxis = (fu: FieldUnit): XAxis => ({
  coord: compass,
  label: (c) => fu.fmt(degToRad(c), fu.sym === '°' ? 0 : 2),
  range: [0, 360],
  wrap: 180,
});

const unitAxis = (fu: FieldUnit): XAxis => ({ coord: (si) => si, label: (si) => fu.fmt(si, 1) });

const W = 320;
const H = 240;
const PAD_L = 46;
const PAD_R = 10;
const PAD_T = 10;
const PAD_B = 30;

/** The plot at its own size, made wider or taller to take the shape of the room it is given. */
function plotFrame(shape: number): PlotFrame {
  return {
    width: Math.max(W, H * shape),
    height: Math.max(H, W / shape),
    padL: PAD_L,
    padR: PAD_R,
    padT: PAD_T,
    padB: PAD_B,
  };
}

function ProfileChart({
  title,
  legs,
  apogee,
  x,
  xSym,
  y,
  ascentLabel,
  descentLabel,
  filled,
}: {
  title: string;
  legs: ProfileLegs;
  apogee: number;
  x: XAxis;
  xSym: string;
  y: FieldUnit;
  ascentLabel: string;
  descentLabel: string;
  filled: boolean;
}) {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(W / H);
  useElementResize(host, (r) => {
    if (r.width > 0 && r.height > 0) setRoom(r.width / r.height);
  });
  const frame = plotFrame(filled ? room : W / H);
  const all = [...legs.ascent, ...legs.descent].map((p) => x.coord(p.value));
  let [lo, hi] = x.range ?? [Math.min(...all), Math.max(...all)];
  if (!(hi > lo)) {
    const pad = Math.abs(lo) * 0.05 || 1;
    lo -= pad;
    hi += pad;
  }
  const top = apogee > 0 ? apogee : 1;
  const px = (v: number) => PAD_L + ((v - lo) / (hi - lo)) * (frame.width - PAD_L - PAD_R);
  const py = (alt: number) => frame.height - PAD_B - (alt / top) * (frame.height - PAD_T - PAD_B);

  const path = (pts: ProfilePoint[]) => {
    const vs = pts.map((p) => x.coord(p.value));
    const jump = (i: number) => i > 0 && x.wrap !== undefined && Math.abs(vs[i]! - vs[i - 1]!) > x.wrap;
    return polylinePath(
      pts.map((p, i) => [px(vs[i]!), py(p.altitude)]),
      'space',
      jump,
    );
  };

  const loUi = x.label(lo);
  const hiUi = x.label(hi);
  const label = t('env.chartAria', { title, lo: loUi, hi: hiUi, unit: xSym, top: y.fmtSym(apogee, 0) });

  return (
    <figure className={`rounded-xl bg-surface p-2 ring-1 ring-line/10 ${filled ? 'flex flex-col' : ''}`}>
      <figcaption className="flex items-center justify-between px-1 pb-1 text-xs">
        <span className="font-semibold text-ink-soft">{title}</span>
        <span className="flex gap-3 text-ink-muted">
          <LegendSwatch color={token('accent-400')} width={16}>
            {ascentLabel}
          </LegendSwatch>
          <LegendSwatch color={token('warn-400')} width={16} opacity={0.6}>
            {descentLabel}
          </LegendSwatch>
        </span>
      </figcaption>
      <div ref={host} className={filled ? 'relative aspect-[4/3] md:aspect-auto md:min-h-0 md:flex-1' : ''}>
        <svg
          viewBox={`0 0 ${frame.width} ${frame.height}`}
          className={filled ? 'absolute inset-0 size-full' : 'w-full'}
          role="img"
          aria-label={label}
        >
          <LAxes frame={frame} xLo={loUi} xHi={hiUi} xSym={xSym} yLo="0" yHi={y.fmt(apogee, 0)} ySym={y.sym} />
          <path d={path(legs.descent)} fill="none" strokeWidth={0.75} strokeOpacity={0.6} className="stroke-warn-400" />
          <path d={path(legs.ascent)} fill="none" strokeWidth={1.75} className="stroke-accent-400" />
        </svg>
      </div>
    </figure>
  );
}
