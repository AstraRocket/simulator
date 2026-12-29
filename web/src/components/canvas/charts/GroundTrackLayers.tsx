import type { DriftRegion } from '../../../services/flight/driftEllipse';
import type { groundPhases } from '../../../services/flight/flightPhases';
import type { GroundPoint, GroundTrackLine } from '../../../services/flight/groundTrack';
import { useSettings } from '../../../state/useSettings';
import {
  EdgedRing,
  LandingRing,
  LinedTrack,
  PhasedTrack,
  SampleDots,
  TrackEdge,
  ZoneEllipse,
} from '../../common/map/PlanMarks';
import type { PlanGeometry } from '../../common/map/PlanView';

/** A track by phase of flight, and the edge that tells its model. */
export interface PhasedLine {
  runs: ReturnType<typeof groundPhases>;
  edge: string;
}

/** Where a drift sweep's flights landed, by stage. */
export function SweepRegions({
  regions,
  ellipses,
  colorOf,
  g: { X, Y, poly, mapOn },
}: {
  regions: readonly DriftRegion[];
  ellipses: ReadonlyMap<number, readonly GroundPoint[]>;
  colorOf: (branch: number) => string;
  g: PlanGeometry;
}) {
  return (
    <>
      {/* Hull and ellipse both on purpose: over a whole-compass sweep the ellipse sits inside the samples. */}
      {regions.map((r) => {
        const color = colorOf(r.branch);
        const ell = ellipses.get(r.branch);
        return (
          <g key={`sweep-${r.branch}`}>
            {r.hull.length >= 3 ? (
              <polygon points={poly(r.hull)} fill={color} fillOpacity={0.14} stroke={color} strokeOpacity={0.45} />
            ) : (
              r.hull.length === 2 && (
                <polyline points={poly(r.hull)} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={2} />
              )
            )}
            {ell && <ZoneEllipse points={poly(ell)} color={color} />}
            <SampleDots samples={r.samples} color={color} mapOn={mapOn} X={X} Y={Y} />
            <g stroke={color} strokeWidth={1.5} strokeOpacity={0.9}>
              <line
                x1={X(r.centroid.east) - 5}
                y1={Y(r.centroid.north)}
                x2={X(r.centroid.east) + 5}
                y2={Y(r.centroid.north)}
              />
              <line
                x1={X(r.centroid.east)}
                y1={Y(r.centroid.north) - 5}
                x2={X(r.centroid.east)}
                y2={Y(r.centroid.north) + 5}
              />
            </g>
          </g>
        );
      })}
    </>
  );
}

/** Each track and its landing; one in `phased` in its phases' colors. */
export function TrackLines({
  lines,
  phased,
  g: { X, Y, poly, mapOn },
}: {
  lines: readonly GroundTrackLine[];
  phased: ReadonlyMap<string, PhasedLine>;
  g: PlanGeometry;
}) {
  const colors = useSettings().settings.phaseColors;
  return (
    <>
      {lines.map((l) => {
        const edge = phased.get(l.key)?.edge;
        return edge && <TrackEdge key={`${l.key}-edge`} points={poly(l.points)} edge={edge} />;
      })}
      {lines.map((l) => {
        const runs = phased.get(l.key)?.runs;
        return (
          <g key={l.key}>
            {runs ? (
              <PhasedTrack runs={runs.map((r) => ({ points: poly(r.points), color: colors[r.phase] }))} />
            ) : (
              <LinedTrack points={poly(l.points)} color={l.color} mapOn={mapOn} />
            )}
          </g>
        );
      })}
      {lines.map((l) => {
        if (!l.landing) return null;
        const edge = phased.get(l.key)?.edge;
        return (
          <g key={`${l.key}-end`}>
            {edge ? (
              <EdgedRing at={l.landing} color={colors.descent} edge={edge} X={X} Y={Y} />
            ) : (
              <LandingRing at={l.landing} r={4} color={l.color} mapOn={mapOn} X={X} Y={Y} />
            )}
          </g>
        );
      })}
    </>
  );
}
