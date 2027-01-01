import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtDegrees, fmtGroundDistance, groundDistanceNumber, useUnits } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import {
  groundTrackLine,
  trackExtent,
  type GroundPoint,
  type GroundTrackLine,
} from '../../../services/flight/groundTrack';
import { ellipsePolygon, type DriftRegion, sweepRegions } from '../../../services/flight/driftEllipse';
import { useWorkspaceStore, selectDriftSweepFor } from '../../../state/store';
import type { LaunchConditions } from '../../../services/design/orkTree';
import { DriftSweepPanel } from './DriftSweepPanel';
import { planSize } from '../../common/map/planSize';
import { PlanView } from '../../common/map/PlanView';
import { mapButtonClass } from '../../common/map/mapButton';
import { useSiteGround } from '../../common/map/useTileVerdict';
import { groundPhases } from '../../../services/flight/flightPhases';
import { useSettings } from '../../../state/useSettings';
import { FillArea, FillButtons } from '../../common/FillArea';
import type { FillState } from '../../common/useFill';
import { CardGroup } from '../../common/CardGroup';
import { modelEdge } from '../../common/map/hazardStyle';
import { LandingList } from '../environment/LandingList';
import { PathKey } from '../flight3d/PhaseLegend';
import { useModelFlights } from '../useModelFlights';
import type { ChartFlight } from './flightChartTraces';
import { StageToggles } from './FlightChartControls';
import { useStageToggles, useStageTraces } from './useChartSeries';
import { useElementResize } from '../../common/useElementResize';
import { token } from '../../common/colorTokens';
import { SweepRegions, TrackLines, type PhasedLine } from './GroundTrackLayers';

export function GroundTrack({
  flight,
  latitudeDeg,
  longitudeDeg,
  launch,
}: {
  flight: ChartFlight;
  latitudeDeg: number | null;
  longitudeDeg: number | null;
  launch: LaunchConditions;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const fitRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(420);
  const { site, ground } = useSiteGround(latitudeDeg, longitudeDeg);

  // The Downrange tile's unit scope, so the summary, this and the hourly landings agree.
  const dist = u.at(unitScope('sim', 'downrange'), 'distance');

  const traces = useStageTraces(flight);
  const lines = useMemo<GroundTrackLine[]>(
    () => traces.map((tr) => groundTrackLine(tr.key, tr.name, tr.color, tr)),
    [traces],
  );
  const toggles = useStageToggles(traces);
  const drawn = lines.filter((l, i) => l.points.length >= 2 && toggles.isOn(traces[i]!));

  // With every model flown, drawn as the 3D path draws them: by phase, each model by its edge.
  const models = useModelFlights(flight.id, flight.result);
  const { settings } = useSettings();
  const colors = settings.phaseColors;
  const phased = useMemo(
    (): ReadonlyMap<string, PhasedLine> =>
      new Map(
        models ? traces.map((tr) => [tr.key, { runs: groundPhases(tr), edge: modelEdge(tr.slot) }] as const) : [],
      ),
    [models, traces],
  );

  // Flown with the simulation's own model, so offered and drawn only with it.
  const swept = useWorkspaceStore((s) => selectDriftSweepFor(s, flight.id));
  const canSweep = !models?.ownSlot;
  const mine = canSweep ? swept : null;
  const [sweepOpen, setSweepOpen] = useState(false);

  const regions = useMemo<DriftRegion[]>(() => (mine ? sweepRegions(mine.landings) : []), [mine]);
  const isRegionOn = (r: DriftRegion) => !traces[r.branch] || toggles.isOn(traces[r.branch]!);

  const ellipses = useMemo(
    () => new Map(regions.flatMap((r) => (r.ellipse ? [[r.branch, ellipsePolygon(r.ellipse)] as const] : []))),
    [regions],
  );

  // Includes the ellipse: at two sigma it can reach past the furthest sample.
  const sweepReach = useMemo<GroundPoint[]>(
    () => regions.flatMap((r) => [...r.samples, ...(ellipses.get(r.branch) ?? [])]),
    [regions, ellipses],
  );

  const extent = useMemo(() => trackExtent(lines, sweepReach), [lines, sweepReach]);

  const regionColor = (branch: number) => lines[branch]?.color ?? lines[0]?.color ?? token('series-1');

  // Also within the space the legend leaves: several stages can wrap it onto more lines.
  useElementResize(fitRef, (r, el) =>
    setSize(Math.max(200, Math.min(r.height, planSize(r.width, el.parentElement?.clientHeight ?? r.height)))),
  );

  const distNum = (m: number) => groundDistanceNumber(dist, m);
  const fmtDist = (m: number) => fmtGroundDistance(dist, m);

  // The landing ring's colors, where the line has its phases'.
  const mark = (l: { key: string; color: string }): CSSProperties => {
    const edge = phased.get(l.key)?.edge;
    return edge ? { backgroundColor: colors.descent, boxShadow: `0 0 0 1.5px ${edge}` } : { backgroundColor: l.color };
  };

  const plan = (filling: FillState) => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 overflow-hidden">
      <div ref={fitRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
        <PlanView
          size={size}
          extent={extent}
          site={site}
          ground={ground}
          fmtDist={fmtDist}
          ariaLabel={t('flight.groundTrackLabel')}
          under={(g) => (
            <SweepRegions regions={regions.filter(isRegionOn)} ellipses={ellipses} colorOf={regionColor} g={g} />
          )}
          overlay={
            <div className="absolute right-1 top-1 flex max-h-[calc(100%-0.5rem)] flex-col items-end gap-1">
              <div className="flex shrink-0 items-center gap-1">
                {canSweep && (
                  <button
                    onClick={() => setSweepOpen((v) => !v)}
                    aria-expanded={sweepOpen}
                    className={`rounded-md ring-1 ring-shade/40 ${mapButtonClass(sweepOpen || !!mine)}`}
                  >
                    {t('sweep.button')}
                    {mine && (
                      <>
                        {' '}
                        <span aria-hidden>●</span>
                        <span className="sr-only">{`(${t('sweep.flown')})`}</span>
                      </>
                    )}
                  </button>
                )}
                <FillButtons {...filling} />
              </div>
              {canSweep && sweepOpen && <DriftSweepPanel simId={flight.id} launch={launch} />}
            </div>
          }
        >
          {(g) => <TrackLines lines={drawn} phased={phased} g={g} />}
        </PlanView>
      </div>

      <div
        role="group"
        aria-label={t('flight.groundTrackReadout')}
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 pb-1"
      >
        {drawn.map((l) => {
          // Index into `lines`, not `drawn`: `drawn` skips short tracks.
          const region = regions.find((r) => r.branch === lines.indexOf(l));
          return (
            <span key={l.key} className="flex items-center gap-1.5 text-[11px] text-ink-soft">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={mark(l)} />
              <span>{l.name}</span>
              {l.landing ? (
                <span className="tabular-nums text-ink-muted">
                  {fmtDist(l.distance)} · {fmtDegrees(u, l.bearing)}
                </span>
              ) : (
                <span className="text-ink-muted">{t('flight.notLanded')}</span>
              )}
              {region && (
                <span className="tabular-nums text-ink-faint">
                  ({/* Unit once, on the far end: "566-707 m" reads as a band. */}
                  {t('sweep.spread', { from: distNum(region.minRangeM), to: fmtDist(region.maxRangeM) })})
                </span>
              )}
            </span>
          );
        })}
        {!drawn.length && <span className="text-[11px] text-ink-faint">{t('flight.groundTrackEmpty')}</span>}
      </div>
    </div>
  );

  const view = (filling: FillState) =>
    !models ? (
      plan(filling)
    ) : (
      <div className="@container/ground h-full overflow-y-auto">
        <div className="flex h-full flex-col gap-2 @[48rem]/ground:flex-row">
          <div className="shrink-0 space-y-2 @[48rem]/ground:w-76 @[48rem]/ground:overflow-y-auto">
            {/* Undoes its own side padding, to line up with the cards. */}
            {toggles.stages.length > 1 && (
              <div className="-mx-3">
                <StageToggles series={toggles} />
              </div>
            )}
            <CardGroup title={t('env.landing.title')}>
              <LandingList flight={flight} sited={site !== null} />
            </CardGroup>
            <PathKey
              own={models.own}
              ownEdge={models.ownSlot ? modelEdge(models.ownSlot) : undefined}
              models={models.others.map((m) => ({ name: m.name, edge: modelEdge(m.slot) }))}
              phases
            />
          </div>
          <div className="min-h-88 min-w-0 flex-1">{plan(filling)}</div>
        </div>
      </div>
    );
  return <FillArea label={t('view.ground')}>{view}</FillArea>;
}
