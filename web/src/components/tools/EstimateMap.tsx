import { useMemo } from 'react';
import { ellipsePolygon } from '../../services/flight/driftEllipse';
import type { LandingRun } from '../../services/landing/landingEstimate';
import { useUnits } from '../../prefs/useUnits';
import { useLandingIn3d } from '../../state/landingZoneStore';
import { LazyBoundary } from '../common/ErrorBoundary';
import { lazyNamed } from '../common/lazyNamed';
import { hourMarks } from '../common/map/hourMarks';
import { LandingMap } from '../common/map/LandingMap';
import { Map3dFrame } from '../common/map/Map3dFrame';
import { MapOr3d } from '../common/map/MapOr3d';

const DescentPath3D = lazyNamed(() => import('../canvas/flight3d/DescentPath3D'), 'DescentPath3D');

/** The estimate from above, or over the landscape. */
export function EstimateMap({
  run,
  latitudeDeg,
  longitudeDeg,
  paneHeight,
}: {
  run: LandingRun;
  latitudeDeg: number;
  longitudeDeg: number;
  paneHeight?: number | undefined;
}) {
  const distanceUnit = useUnits().plain('distance');
  const in3d = useLandingIn3d();
  const { estimate: e, outlooks, answer } = run;
  const hours = useMemo(() => hourMarks(e.byHour, 0, answer.timezone), [e.byHour, answer.timezone]);
  const zones = e.ensemble ? outlooks.bodies[0]?.zones : undefined;
  const ellipse = e.ensemble ? null : e.ellipse;
  const outlines = useMemo(() => {
    if (zones || !ellipse) return zones ?? null;
    const ring = ellipsePolygon(ellipse);
    return [{ lines: ring.map((p, i): [typeof p, typeof p] => [p, ring[(i + 1) % ring.length]!]) }];
  }, [zones, ellipse]);
  const drawn = {
    latitudeDeg,
    longitudeDeg,
    path: e.nominal.path,
    samples: e.samples,
    hours,
    hazards: outlooks.hazardMap,
  };
  return (
    <>
      {in3d ? (
        <Map3dFrame paneHeight={paneHeight}>
          {(loading) => (
            <LazyBoundary fallback={loading} wayOut={<MapOr3d />}>
              <DescentPath3D {...drawn} zones={outlines} />
            </LazyBoundary>
          )}
        </Map3dFrame>
      ) : (
        <LandingMap
          {...drawn}
          landing={e.nominal.landing}
          ellipse={ellipse}
          zones={zones}
          paneHeight={paneHeight}
          distanceUnit={distanceUnit}
        />
      )}
    </>
  );
}
