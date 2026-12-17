import { useMemo } from 'react';
import type { HazardMap } from '../../../services/altimeterCloud/landingHazards';
import type { LandingZone } from '../../../services/landing/landingZones';
import type { PlanGeometry } from './PlanView';
import { LINER } from './mapStyle';
import { paintHazards } from './paintHazards';
import { token } from '../colorTokens';

/** The smaller the share, the heavier the line. */
const WIDTHS = [2.5, 1.75, 1.25];

export function ZoneOutlines({ zones, g }: { zones: readonly LandingZone[]; g: PlanGeometry }) {
  return (
    <>
      {zones.map((z, i) => {
        const d = z.lines
          .map(([p, q]) => {
            const at = (v: number) => v.toFixed(1);
            return `M${at(g.X(p.east))} ${at(g.Y(p.north))}L${at(g.X(q.east))} ${at(g.Y(q.north))}`;
          })
          .join('');
        const width = WIDTHS[i] ?? 1;
        return (
          <g key={z.share} fill="none" strokeLinecap="round">
            {g.mapOn && <path d={d} stroke={LINER} strokeWidth={width + 1.75} />}
            <path d={d} stroke={token('warn-400')} strokeWidth={width} />
          </g>
        );
      })}
    </>
  );
}

/** Pixels a side: about the hazard grids' own resolution over a few kilometers. */
const PIXELS = 300;

export function HazardLayer({ map, extent, g }: { map: HazardMap; extent: number; g: PlanGeometry }) {
  const href = useMemo(() => paintHazards(map, { east: 0, north: 0 }, extent, PIXELS)?.toDataURL(), [map, extent]);
  if (!href) return null;
  const x = g.X(-extent);
  const side = g.X(extent) - x;
  return <image href={href} x={x} y={g.Y(extent)} width={side} height={side} opacity={0.5} />;
}
