import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fmtGroundDistance, type FieldUnit } from '../../../prefs/useUnits';
import { distanceFromPad, trackExtent, type GroundPoint } from '../../../services/flight/groundTrack';
import { ellipsePolygon, type DriftEllipse } from '../../../services/flight/driftEllipse';
import type { LandingZone } from '../../../services/landing/landingZones';
import type { HazardMap } from '../../../services/altimeterCloud/landingHazards';
import { HourLandings } from './HourLandings';
import { hourSpread, type HourMark } from './hourMarks';
import { HazardLayer, ZoneOutlines } from './ZoneMarks';
import { LandingRing, LinedTrack, SampleDots, ZoneEllipse } from './PlanMarks';
import { MapOr3d } from './MapOr3d';
import { MapSwitch } from './MapSwitch';
import { PlanView } from './PlanView';
import { planSize } from './planSize';
import { useSettings } from '../../../state/useSettings';
import { useGroundLayer } from './useTileVerdict';
import { useElementResize } from '../useElementResize';
import { token } from '../colorTokens';

const NO_ZONES: readonly LandingZone[] = [];
const NO_HOURS: readonly HourMark[] = [];

export function LandingMap({
  latitudeDeg,
  longitudeDeg,
  path,
  landing,
  samples,
  ellipse,
  zones = NO_ZONES,
  hours = NO_HOURS,
  hazards = null,
  distanceUnit,
  paneHeight,
}: {
  latitudeDeg: number;
  longitudeDeg: number;
  path: readonly GroundPoint[];
  /** Null when the flight drawn did not land: only the samples are marked. */
  landing: GroundPoint | null;
  samples: readonly GroundPoint[];
  ellipse: DriftEllipse | null;
  zones?: readonly LandingZone[];
  hours?: readonly HourMark[];
  hazards?: HazardMap | null;
  distanceUnit: FieldUnit;
  /** The height of the results pane to fill; without one, the map keeps to a card's size. */
  paneHeight?: number | undefined;
}) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(320);
  const size = paneHeight === undefined ? Math.max(240, Math.min(width, 640)) : planSize(width, paneHeight);
  const fitRef = useRef<HTMLDivElement>(null);
  const ground = useGroundLayer(true);
  const { settings, update } = useSettings();
  const showHazards = settings.landingHazards;
  // Either can be turned off while the other is there to see; one alone is always drawn.
  const both = (zones.length > 0 || ellipse !== null) && hours.length > 0;
  const showZone = !both || settings.flightZone;
  const showHours = !both || settings.landingHours;

  useElementResize(fitRef, (r) => setWidth(r.width));

  const zone = useMemo(() => (ellipse ? ellipsePolygon(ellipse) : []), [ellipse]);
  const extent = useMemo(
    () =>
      trackExtent(
        [],
        // What is turned off counts too, so the frame stays put.
        [
          ...path,
          ...samples,
          ...zone,
          ...zones.flatMap((z) => z.lines.flat()),
          ...hours.map((h) => h.at),
          ...hourSpread(hours),
          ...(landing ? [landing] : []),
        ],
      ),
    [path, samples, zone, zones, hours, landing],
  );

  const fmtDist = (m: number) => fmtGroundDistance(distanceUnit, m);

  return (
    <div ref={fitRef} className="flex w-full flex-col items-center gap-1">
      <PlanView
        size={size}
        extent={extent}
        site={{ lat: latitudeDeg, lon: longitudeDeg }}
        ground={ground}
        corner={<MapOr3d />}
        fmtDist={fmtDist}
        ariaLabel={
          landing
            ? t('landing.mapLabel', { distance: fmtDist(distanceFromPad(landing)) })
            : t('landing.mapLabelSamples')
        }
        under={(g) => {
          const { X, Y, poly, mapOn } = g;
          return (
            <>
              {hazards && showHazards && <HazardLayer map={hazards} extent={extent} g={g} />}
              {showZone && zone.length > 2 && <ZoneEllipse points={poly(zone)} color={token('warn-500')} />}
              {showZone && (
                <>
                  <SampleDots samples={samples} color={token('warn-300')} mapOn={mapOn} X={X} Y={Y} />
                  <ZoneOutlines zones={zones} g={g} />
                </>
              )}
            </>
          );
        }}
      >
        {(g) => (
          <>
            <LinedTrack points={g.poly(path)} color={token('accent-400')} mapOn={g.mapOn} />
            {landing && <LandingRing at={landing} r={5} color={token('accent-400')} mapOn={g.mapOn} X={g.X} Y={g.Y} />}
            {showHours && <HourLandings marks={hours} g={g} />}
          </>
        )}
      </PlanView>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        {both && (
          <>
            <MapSwitch label={t('env.landing.showZone')} on={showZone} set={(flightZone) => update({ flightZone })} />
            <MapSwitch
              label={t('env.landing.showHours')}
              on={showHours}
              set={(landingHours) => update({ landingHours })}
            />
          </>
        )}
        {hazards && (
          <MapSwitch label={t('outlook.show')} on={showHazards} set={(landingHazards) => update({ landingHazards })} />
        )}
      </div>
    </div>
  );
}
