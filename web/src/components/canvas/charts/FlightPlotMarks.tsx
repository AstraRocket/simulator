import { token } from '../../common/colorTokens';

const SHAPE: Record<string, string> = {
  LAUNCH: 'M0,-5 L5,4 L-5,4 Z',
  IGNITION: 'M0,-5 L5,4 L-5,4 Z',
  LIFTOFF: 'M0,-5 L5,4 L-5,4 Z',
  LAUNCHROD: 'M-1.5,-5 H1.5 V5 H-1.5 Z',
  BURNOUT: 'M-4,-4 H4 V4 H-4 Z',
  EJECTION_CHARGE: 'M0,-5.5 L1.5,-1.5 L5.5,0 L1.5,1.5 L0,5.5 L-1.5,1.5 L-5.5,0 L-1.5,-1.5 Z',
  STAGE_SEPARATION: 'M-5,-4 H5 V-1 H-5 Z M-5,1 H5 V4 H-5 Z',
  APOGEE: 'M0,-5.5 L5.5,0 L0,5.5 L-5.5,0 Z',
  RECOVERY_DEVICE_DEPLOYMENT: 'M-5.5,2 A5.5,5.5 0 0 1 5.5,2 Z',
  TUMBLE: 'M-4.5,-2.5 L-2.5,-4.5 L0,-2 L2.5,-4.5 L4.5,-2.5 L2,0 L4.5,2.5 L2.5,4.5 L0,2 L-2.5,4.5 L-4.5,2.5 L-2,0 Z',
  GROUND_HIT: 'M0,5 L5,-4 L-5,-4 Z',
};
const ROUND = 'M-4,0 A4,4 0 1 1 4,0 A4,4 0 1 1 -4,0 Z';

/** The symbol of an event type, centered on `x`, `y`. */
export function EventMark({ type, x, y, title }: { type: string; x: number; y: number; title?: string }) {
  return (
    <path
      d={SHAPE[type] ?? ROUND}
      transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
      fill={token('warn-400')}
      stroke={token('surface')}
      strokeWidth={1}
    >
      {title && <title>{title}</title>}
    </path>
  );
}
