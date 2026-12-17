import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlightEventType, FlightResult, RocketTree } from '../../../engine/types';
import { useSettings } from '../../../state/useSettings';
import { fmtSpoken, withFixedUnit } from '../../../i18n/format';
import { useUnits, type FieldUnit } from '../../../prefs/useUnits';
import { unitScope } from '../../../prefs/units';
import { carrierAt, flightBodies } from '../../../services/flight/flightBodies';
import { eventLabel, eventRows, type EventRow } from '../../../services/flight/flightEvents';
import { windAt } from '../../../services/flight/flightWind';
import { usePadRose } from './scenery/usePadRose';
import type { LauncherKind } from '../../../services/design/launcher';
import { lerpAt } from '../../../services/flight/interpolate';
import { eventPills, flightStageNames, flightVideoNaming } from './flightScene';
import { useWorkspaceStore, selectDesignName } from '../../../state/store';
import type { Exhaust } from '../../../services/motors/exhaust';
import type { MotorDims } from '../../../tree/partExtent';
import { TILE_SOURCES } from '../../../services/map/slippyMap';
import { LAYERS } from '../../common/map/mapStyle';
import { MapCredit, TileLayerButtons } from '../../common/map/MapParts';
import { useFold } from './useFold';
import { FoldButton } from './FoldButton';
import { PhaseLegend } from './PhaseLegend';
import type { LaunchConditions } from '../../../services/design/orkTree';
import { LandscapePanel } from './LandscapePanel';
import { FlightDial } from './FlightDial';
import { dialFace } from './flightDialFace';
import { FlightPathScene } from './FlightPathScene';
import { FlightLabels, TargetRingMark } from './FlightLabels';
import { FlightCountdown, FlightPlaybackBar } from './FlightPlaybackBar';
import { useFlightPlayback, type FlightOpening } from './useFlightPlayback';
import { useFlightRecorder } from './useFlightRecorder';
import { canSpeak, useFlightVoice, type Callout } from './useFlightVoice';
import { canRecordVideo, captionAt } from '../../../services/exports/flightVideo';
import { landedOnTerrain } from './useFlightTerrain';
import { useFlightLand } from './useFlightLand';
import { TerrainCredits, TerrainPanel } from './FlightTerrainParts';

// Seconds of video each event's caption stays up.
const CALLOUT_HOLD_S = 2.5;
const CALLOUT_MIN_ALT_M = 1;

// As the engine's, for a flight whose launch is unknown.
const DEFAULT_ROD_M = 1;

const MARKED: readonly string[] = [
  'LIFTOFF',
  'BURNOUT',
  'STAGE_SEPARATION',
  'APOGEE',
  'RECOVERY_DEVICE_DEPLOYMENT',
  'GROUND_HIT',
] satisfies FlightEventType[];

const markedEvents = (result: FlightResult, duration: number): EventRow[] =>
  eventRows(result).filter((e) => MARKED.includes(e.type) && e.time <= duration);

/** The video's caption and the voice's words; liftoff and landing are at the ground, where height says nothing. */
function eventCallout(time: number, name: string, altM: number, unit: FieldUnit): Callout {
  if (altM <= CALLOUT_MIN_ALT_M) return { time, text: name };
  return {
    time,
    text: `${name} ${unit.fmtSym(altM)}`,
    spoken: `${name} ${fmtSpoken(unit.toUi(altM), unit.sym)}`,
  };
}

export function FlightPath3D({
  result,
  tree,
  motors,
  exhausts,
  rodLengthM,
  latitudeDeg,
  longitudeDeg,
  launch,
  pad: padIn = { windFromDeg: null, launcher: 'rod' },
  opening,
}: {
  result: FlightResult;
  tree: RocketTree;
  motors?: MotorDims;
  exhausts?: Readonly<Record<string, Exhaust>>;
  rodLengthM?: number | null;
  latitudeDeg?: number | null;
  longitudeDeg?: number | null;
  /** As flown, for the wind arrows. */
  launch?: LaunchConditions;
  /** Where the pad wind comes from (true degrees, null in calm air), and what the rocket rides. */
  pad?: { windFromDeg: number | null; launcher: LauncherKind };
  opening?: FlightOpening;
}) {
  const { t } = useTranslation();
  const u = useUnits();
  const altitudeUnit = u.at(unitScope('sim', 'apogee'), 'distance');
  const velocityUnit = u.at(unitScope('sim', 'maxSpeed'), 'velocity');
  const { settings, update } = useSettings();
  const phase = settings.phaseColors;
  const controls = useFlightPlayback(settings.replaySpeed, opening);
  const { progress } = controls;
  const bodies = useMemo(() => flightBodies(tree, result), [tree, result]);
  // Another flight may have fewer.
  const tracked = controls.tracked < bodies.length ? controls.tracked : 0;
  const place = { latitudeDeg, longitudeDeg, launch };
  const { site, ground, mapSource, terrain, scene, trueScene, landed, look, velocityAt, setView, panel } =
    useFlightLand(result, phase, place, { ...controls, tracked });
  const names = useMemo(() => flightStageNames(result, t), [result, t]);
  const designName = useWorkspaceStore(selectDesignName);
  const playback = { ...controls, setView, tracked };
  const { duration } = scene;
  const events = useMemo(
    () => landedOnTerrain(markedEvents(result, Infinity), landed).filter((e) => e.time <= duration),
    [result, duration, landed],
  );
  const nowT = progress * duration;
  const track = scene.tracks[playback.tracked] ?? scene;
  const carrier = bodies[carrierAt(bodies, playback.tracked, nowT)];
  const wind = carrier ? windAt(carrier.branch.series, nowT) : null;
  const roseRef = useRef<SVGGElement>(null);
  const rose = usePadRose(padIn.windFromDeg, latitudeDeg, longitudeDeg);
  const pad = useMemo(() => ({ launcher: padIn.launcher, rose }), [padIn.launcher, rose]);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ringLabelRef = useRef<HTMLDivElement>(null);
  const ringPlaceRef = useRef<HTMLDivElement>(null);
  const callouts = useMemo(
    () => events.map((e) => eventCallout(e.time, eventLabel(t, e, names), e.altitude ?? 0, altitudeUnit)),
    [events, names, t, altitudeUnit],
  );
  const labels = settings.flightLabels;
  const pills = useMemo(
    () =>
      labels
        ? eventPills(
            scene,
            events.map((e) => ({ time: e.time, branch: e.branch, text: eventLabel(t, e, names) })),
          )
        : [],
    [labels, scene, events, names, t],
  );
  const ticks = useMemo(
    () => (duration > 0 ? [...new Set(events.map((e) => e.time))].map((time) => time / duration) : []),
    [events, duration],
  );
  const boxRef = useRef<HTMLDivElement>(null);
  // Read each video frame from the live clock: `nowT` lags by the HUD throttle.
  const recorder = useFlightRecorder(
    boxRef,
    controls,
    () => {
      const at = controls.progressRef.current * duration;
      const liveCarrier = bodies[carrierAt(bodies, playback.tracked, at)];
      const liveWind = liveCarrier ? windAt(liveCarrier.branch.series, at) : null;
      return {
        hud: [
          { label: t('flight.altitude'), value: altitudeUnit.fmtSym(lerpAt(track.times, track.alts, at) ?? 0) },
          { label: t('flight.velocity'), value: velocityUnit.fmtSym(lerpAt(track.times, track.vels, at) ?? 0) },
          { label: t('flight.time'), value: withFixedUnit(at, t('units.second')) },
        ],
        legend: [
          { color: phase.boost, label: t('flight.boost') },
          { color: phase.coast, label: t('flight.coast') },
          { color: phase.descent, label: t('flight.descent') },
        ],
        dial: dialFace(liveWind, roseRef.current, u, t('flight.north')),
        // Held for the same stretch of video whatever the playback speed.
        caption: captionAt(callouts, at, CALLOUT_HOLD_S * controls.speed),
        timeline: { progress: controls.progressRef.current, ticks },
        clock: { at, callouts },
      };
    },
    () => flightVideoNaming(designName),
  );
  const [canRecord] = useState(canRecordVideo);
  const [speaks] = useState(canSpeak);
  const handed = recorder.wrap(playback);
  useFlightVoice(speaks ? settings.flightVoice : null, playback, nowT, callouts);
  const fold = useFold();

  // Every hook sits above the empty-state return so the hook count never changes.
  if (scene.scenePts.length < 2) {
    return <div className="grid h-full place-items-center text-sm text-ink-faint">{t('sim.prompt')}</div>;
  }

  return (
    <div ref={boxRef} className="relative h-full overflow-hidden rounded-xl bg-canvas ring-1 ring-line/10">
      <FlightPathScene
        scene={scene}
        pills={pills}
        labelRefs={labelRefs}
        ringLabelRef={ringLabelRef}
        ringPlaceRef={ringPlaceRef}
        bodies={bodies}
        tree={tree}
        motors={motors}
        exhausts={exhausts}
        site={site}
        mapSource={mapSource}
        ground={ground}
        look={look}
        velocityAt={velocityAt}
        rodLengthM={rodLengthM ?? DEFAULT_ROD_M}
        pad={pad}
        effects={settings.flightEffects}
        roseRef={roseRef}
        nowT={nowT}
        playback={handed}
      />
      <FlightLabels pills={pills} nowT={nowT} labelRefs={labelRefs} />
      <TargetRingMark placeRef={ringPlaceRef} ringRef={ringLabelRef} />

      <div className="pointer-events-none absolute left-3 top-3 flex gap-3 rounded-lg bg-surface/80 px-3 py-2 text-xs ring-1 ring-line/10">
        <Hud label={t('flight.altitude')} value={altitudeUnit.fmtSym(lerpAt(track.times, track.alts, nowT) ?? 0)} />
        <Hud label={t('flight.velocity')} value={velocityUnit.fmtSym(lerpAt(track.times, track.vels, nowT) ?? 0)} />
        <Hud label={t('flight.time')} value={withFixedUnit(nowT, t('units.second'))} />
      </div>
      <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-2">
        {fold.shown && <PhaseLegend />}
        <FlightDial roseRef={roseRef} wind={wind} />
      </div>
      <div
        className={`absolute left-3 top-16 flex flex-col items-start gap-1 ${fold.small ? 'max-h-[calc(100%-14rem)] overflow-y-auto' : ''}`}
      >
        {fold.small && (
          <FoldButton open={fold.open} onToggle={fold.setOpen} label={t('flight.panels')}>
            {t('flight.panels')}
          </FoldButton>
        )}
        {fold.shown && site && (
          <>
            <TileLayerButtons layers={LAYERS} value={ground.layer} onPick={ground.pick} className="" />
            <TerrainPanel terrain={terrain} result={result} scene={trueScene} names={names} />
          </>
        )}
        {fold.shown && <LandscapePanel {...panel} />}
      </div>
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-end gap-1">
        {mapSource && <MapCredit className="">{TILE_SOURCES[mapSource].attribution}</MapCredit>}
        <TerrainCredits terrain={terrain} />
        {recorder.error && (
          <MapCredit warn className="">
            {t('flight.recordFailed', { message: recorder.error })}
          </MapCredit>
        )}
        {ground.source && ground.imagery === 'unavailable' && (
          <MapCredit warn className="">
            {t('map.offline')}
          </MapCredit>
        )}
        <FlightPlaybackBar
          playback={handed}
          nowT={nowT}
          duration={duration}
          bodies={names}
          events={events}
          effects={settings.flightEffects}
          onEffects={(v) => update({ flightEffects: v })}
          labels={labels}
          onLabels={(v) => update({ flightLabels: v })}
          voice={speaks}
          recorder={canRecord ? recorder : undefined}
        />
      </div>
      <FlightCountdown countdown={playback.countdown} />
    </div>
  );
}

function Hud({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col leading-tight">
      <span className="text-[9px] uppercase tracking-wide text-ink-muted">{label}</span>
      <span className="font-semibold tabular-nums text-ink-strong">{value}</span>
    </span>
  );
}
