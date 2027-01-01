import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useWorkspaceStore } from '../../state/store';
import type { ResultFlight } from '../../services/flight/simulations';
import type { FlightResult } from '../../engine/types';
import { TreeSchematic } from './schematic/TreeSchematic';
import { AftView } from './schematic/AftView';
import { FlightChart } from './charts/FlightChart';
import { GroundTrack } from './charts/GroundTrack';
import { LandingView } from './environment/LandingView';
import { EnvironmentView } from './environment/EnvironmentView';
import { FlightCard } from '../sim/FlightCard';
import { SummaryView } from '../sim/SummaryView';
import { FlightPathPane } from './flight3d/FlightPathPane';
import { InfoOverlay } from './InfoOverlay';
import { AeroAnalysis } from './aero/AeroAnalysis';
import { FillArea } from '../common/FillArea';
import { LazyBoundary } from '../common/ErrorBoundary';
import { lazyNamed } from '../common/lazyNamed';
import { useExportData } from './useExportData';
import { useViewPrefs } from './useViewPrefs';
import { useFlownMotors } from './useFlownMotors';
import { degToRad, radToDeg } from '../../prefs/units';
import { useUnits } from '../../prefs/useUnits';
import { useDesignFigure } from './useDesignFigure';
import { RULER_H } from './schematic/schematicLayout';
import { hiddenPartIds } from '../../tree/partVisibility';
import { graphics3d } from '../../services/app/graphics';
import { Graphics3dOffNotice } from '../common/Graphics3dOff';

const Rocket3D = lazyNamed(() => import('./rocket3d/Rocket3D'), 'Rocket3D');

const ROLL_GUTTER = 30;

export function CenterCanvas({
  flight,
  pathResult,
  ctrlSlot,
  presetSlot,
  flow = false,
}: {
  flight: ResultFlight | null;
  pathResult: FlightResult | null;
  ctrlSlot: HTMLDivElement | null;
  presetSlot: HTMLDivElement | null;
  flow?: boolean;
}) {
  const { t } = useTranslation();
  const view = useWorkspaceStore((s) => s.view);
  const twoD = useWorkspaceStore((s) => s.twoD);
  const roll = useWorkspaceStore((s) => s.roll);
  const onRollBy = useWorkspaceStore((s) => s.rollBy);
  const resetKey = useWorkspaceStore((s) => s.resetKey);
  // The flight path draws `design`: figure styles do not reach it.
  const { design, tree, motors } = useDesignFigure();
  const hiddenParts = useWorkspaceStore((s) => s.hiddenParts);
  // The flight path draws every part too: hiding is for looking at the design.
  const hiddenIds = useMemo(() => hiddenPartIds(design.components, hiddenParts), [design.components, hiddenParts]);
  const info = useWorkspaceStore((s) => s.info);
  const selectedId = useWorkspaceStore((s) => s.selectedId);
  const onSelect = useWorkspaceStore((s) => s.setSelectedId);
  const setErr = useWorkspaceStore((s) => s.setErr);
  const flown = useFlownMotors(design, view === 'path');
  const exportData = useExportData(motors);
  const { showMarkers, showInfoCard, showGrid, rulers } = useViewPrefs();
  const loading = <div className="grid h-full place-items-center text-sm text-ink-faint">{t('view.loading3d')}</div>;
  const gl = graphics3d();
  const prompt = <div className="grid h-full place-items-center text-sm text-ink-faint">{t('sim.prompt')}</div>;

  return (
    <div className="relative min-h-0 w-full flex-1 overflow-hidden px-3 pb-2 pt-2">
      {view === '2d' && <RollSlider />}
      {(view === '2d' || view === '3d') && showInfoCard && (
        <div
          className="absolute z-20"
          style={
            view === '2d'
              ? { left: (rulers.left ? 60 : 44) + ROLL_GUTTER, top: 12 + (rulers.top ? RULER_H : 0) }
              : { left: 12, top: 12 }
          }
        >
          <InfoOverlay info={info} />
        </div>
      )}
      {view === '2d' ? (
        <div className="h-full" style={{ paddingLeft: ROLL_GUTTER }}>
          {twoD === 'side' ? (
            <TreeSchematic
              key={`side-${resetKey}`}
              tree={tree}
              info={info}
              motors={motors}
              hiddenIds={hiddenIds}
              showGrid={showGrid}
              fillHeight
              roll={roll}
              onRoll={onRollBy}
              selectedId={selectedId}
              onSelect={onSelect}
              controlsSlot={ctrlSlot}
              showMarkers={showMarkers}
              rulers={rulers}
              exportData={exportData}
              onError={setErr}
            />
          ) : (
            <AftView
              key={`aft-${resetKey}`}
              tree={tree}
              roll={roll}
              motors={motors}
              hiddenIds={hiddenIds}
              onRoll={onRollBy}
            />
          )}
        </div>
      ) : view === '3d' ? (
        gl.reason ? (
          <Graphics3dOffNotice reason={gl.reason} />
        ) : (
          <LazyBoundary fallback={loading}>
            <Rocket3D
              tree={tree}
              info={info}
              motors={motors}
              hiddenIds={hiddenIds}
              selectedId={selectedId}
              onSelect={onSelect}
              showMarkers={showMarkers}
              exportData={exportData}
              onError={setErr}
              ctrlSlot={ctrlSlot}
              presetSlot={presetSlot}
            />
          </LazyBoundary>
        )
      ) : view === 'flight' ? (
        // Keyed on the simulation, not reset in an effect: effect-based resets blank the first frame.
        <div className="h-full p-2">
          {flight ? <FlightChart key={flight.id} flight={flight} flow={flow} /> : prompt}
        </div>
      ) : view === 'summary' ? (
        <div className="h-full">{flight ? <SummaryView /> : prompt}</div>
      ) : view === 'path' ? (
        <FillArea label={t('view.path')} offered={pathResult !== null && !gl.reason}>
          {(filling) => (
            <div className="relative h-full p-2">
              {gl.reason ? (
                <Graphics3dOffNotice reason={gl.reason} />
              ) : (
                <FlightPathPane
                  flight={flight}
                  pathResult={pathResult}
                  design={design}
                  {...flown}
                  loading={loading}
                  filling={filling}
                />
              )}
            </div>
          )}
        </FillArea>
      ) : view === 'ground' ? (
        <div className="h-full p-2">
          {flight ? (
            // The flight's own launch site: the picker may show a row other than the active one.
            <GroundTrack
              flight={flight}
              latitudeDeg={flight.launch.latitudeDeg}
              longitudeDeg={flight.launch.longitudeDeg}
              launch={flight.launch}
            />
          ) : (
            prompt
          )}
        </div>
      ) : view === 'landing' ? (
        <div className="h-full">{flight ? <LandingView flight={flight} /> : prompt}</div>
      ) : view === 'environment' ? (
        <div className="h-full">{flight ? <EnvironmentView flight={flight} /> : prompt}</div>
      ) : view === 'card' ? (
        <div className="h-full">{flight ? <FlightCard flight={flight} /> : prompt}</div>
      ) : (
        // Not the run prompt: drag comes from the build, and AeroAnalysis says when there is none.
        <div className="h-full p-2">
          <AeroAnalysis />
        </div>
      )}
    </div>
  );
}

function RollSlider() {
  const { t } = useTranslation();
  const roll = useWorkspaceStore((s) => s.roll);
  const onRollValue = useWorkspaceStore((s) => s.setRoll);
  const u = useUnits();
  // The slider runs in degrees whatever the user's angle unit.
  const deg = Math.round(radToDeg(roll));
  // A radian needs two decimals to move with a 5° step.
  const digits = u.sym('angle') === '°' ? 0 : 2;
  const shown = u.fmtSym('angle', degToRad(deg), digits);
  return (
    <div
      className="absolute inset-y-2 left-1 z-10 flex w-8 flex-col items-center text-[11px] font-semibold leading-none text-ink-soft"
      title={t('view.rollHint')}
    >
      <span className="pb-1">{u.fmtSym('angle', 0, digits)}</span>
      <input
        type="range"
        min={0}
        max={360}
        step={5}
        value={deg}
        onChange={(e) => onRollValue(degToRad(parseFloat(e.target.value)))}
        title={t('view.roll', { deg: shown })}
        aria-label={t('view.rollAria')}
        aria-valuetext={shown}
        className="accent-accent-500"
        style={{ writingMode: 'vertical-lr', width: '100%', flex: '1 1 0%', minHeight: 0 }}
      />
      <span className="pt-1">{u.fmtSym('angle', 2 * Math.PI, digits)}</span>
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-raised/95 px-0.5 py-0.5 text-[9px] text-accent-300 ring-1 ring-line/10">
        {shown}
      </span>
    </div>
  );
}
