import { hourSpread, spreadApart, type HourMark } from './hourMarks';
import { HALO, LINER } from './mapStyle';
import type { PlanGeometry } from './PlanView';
import { token } from '../colorTokens';

const LABEL_GAP = 12;
// Room for a label and its leader; without it, the labels go on the other side.
const LABEL_ROOM = 84;
const LEADER = 16;

/** Each forecast hour's landing and the outline around them; the labels stand in a column, so none covers another. */
export function HourLandings({ marks, g }: { marks: readonly HourMark[]; g: PlanGeometry }) {
  if (!marks.length) return null;
  const ink = token(g.mapOn ? 'on-accent' : 'ink');
  const dots = marks.map((m) => [g.X(m.at.east), g.Y(m.at.north)] as const);
  const xs = dots.map(([x]) => x);
  const ys = spreadApart(
    dots.map(([, y]) => y),
    LABEL_GAP,
  );
  const onRight = Math.max(...xs) + LABEL_ROOM < 2 * g.half;
  const column = onRight ? Math.max(...xs) + LEADER : Math.min(...xs) - LEADER;
  const spread = hourSpread(marks);
  const outline = g.poly(spread);
  return (
    <g data-hour-landings>
      {spread.length > 0 && (
        <>
          {g.mapOn && <polygon points={outline} fill="none" stroke={LINER} strokeWidth={3} />}
          <polygon
            points={outline}
            fill={ink}
            fillOpacity={0.08}
            stroke={ink}
            strokeWidth={1.25}
            strokeDasharray="5 4"
          />
        </>
      )}
      {marks.map((m, i) => {
        const [x, y] = dots[i]!;
        const labelY = ys[i]!;
        const color = m.flown ? token('accent-300') : ink;
        return (
          <g key={m.label}>
            <line x1={x} y1={y} x2={column} y2={labelY} stroke={color} strokeWidth={0.75} strokeOpacity={0.8} />
            <circle cx={x} cy={y} r={2.8} fill={color} stroke={LINER} strokeWidth={g.mapOn ? 1 : 0} />
            <text
              x={column + (onRight ? 3 : -3)}
              y={labelY + 3.5}
              textAnchor={onRight ? 'start' : 'end'}
              fill={color}
              style={g.mapOn ? HALO : undefined}
              className="text-[10px] font-semibold tabular-nums"
            >
              {m.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
