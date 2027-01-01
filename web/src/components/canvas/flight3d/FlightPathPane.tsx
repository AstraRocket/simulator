import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { selectActive, useWorkspaceStore } from '../../../state/store';
import type { ResultFlight } from '../../../services/flight/simulations';
import type { FlightResult, RocketTree } from '../../../engine/types';
import type { Exhaust } from '../../../services/motors/exhaust';
import type { MotorDims } from '../../../tree/partExtent';
import { padWindFromDeg } from '../../../services/flight/bearing';
import { launcherKind } from '../../../services/design/launcher';
import { FillButtons } from '../../common/FillArea';
import type { FillState } from '../../common/useFill';
import { LazyBoundary } from '../../common/ErrorBoundary';
import { lazyNamed } from '../../common/lazyNamed';
import type { FlightOpening } from './useFlightPlayback';
import { FlightPathExport } from './export/FlightPathExport';

const FlightPath3D = lazyNamed(() => import('./FlightPath3D'), 'FlightPath3D');
const PadPreview3D = lazyNamed(() => import('./scenery/PadPreview3D'), 'PadPreview3D');

/** The 3D flight path; before any run, the pad as the launch panel sets it. */
export function FlightPathPane({
  flight,
  pathResult,
  design,
  motors,
  exhausts,
  loading,
  opening,
  filling,
}: {
  flight: ResultFlight | null;
  pathResult: FlightResult | null;
  design: RocketTree;
  motors?: MotorDims;
  exhausts?: Readonly<Record<string, Exhaust>>;
  loading: ReactNode;
  opening?: FlightOpening;
  /** Left out where the view around this one is what fills the window. */
  filling?: FillState;
}) {
  const { t } = useTranslation();
  // The one being edited: the preview follows the launch panel.
  const activeLaunch = useWorkspaceStore((s) => selectActive(s).launch);
  // The simulation's choice, else what the design's lugs or buttons suggest.
  const designLauncher = launcherKind(design) ?? 'rod';
  if (!pathResult) {
    return (
      <>
        <LazyBoundary fallback={loading}>
          <PadPreview3D launch={activeLaunch} launcher={activeLaunch.launcher ?? designLauncher} />
        </LazyBoundary>
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center">
          <div className="rounded-lg bg-surface/80 px-3 py-1.5 text-sm text-ink-faint ring-1 ring-line/10">
            {t('sim.prompt')}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <LazyBoundary fallback={loading} wayOut={opening?.lead}>
        <FlightPath3D
          simId={flight?.id}
          result={pathResult}
          tree={design}
          motors={motors}
          exhausts={exhausts}
          rodLengthM={flight?.launch.launchRodLengthM}
          latitudeDeg={flight?.launch.latitudeDeg}
          longitudeDeg={flight?.launch.longitudeDeg}
          launch={flight?.launch}
          opening={opening}
          pad={{
            windFromDeg: flight ? padWindFromDeg(flight.launch) : null,
            launcher: flight?.launch.launcher ?? designLauncher,
          }}
        />
      </LazyBoundary>
      <div className="pointer-events-none absolute inset-x-0 top-5 z-10 flex max-sm:top-18 justify-center">
        <div className="pointer-events-auto flex items-center gap-1">
          <FlightPathExport variant="overlay" flight={flight} />
          {filling && <FillButtons {...filling} />}
        </div>
      </div>
    </>
  );
}
