import { useTranslation } from 'react-i18next';
import { graphics3d } from '../../../services/app/graphics';
import type { ResultFlight } from '../../../services/flight/simulations';
import { planSize } from '../../common/map/planSize';
import { useIsSmallScreen } from '../../common/useMediaQuery';
import { Graphics3dOffNotice } from '../../common/Graphics3dOff';
import { FlightPathPane } from '../flight3d/FlightPathPane';
import { useDesignFigure } from '../useDesignFigure';
import { useFlownMotors } from '../useFlownMotors';

/** The 3D path, opened on the country around the landings; its stage picker and the zone's are one choice. */
export function Landing3D({
  flight,
  stage,
  onStage,
  paneHeight,
}: {
  flight: ResultFlight;
  stage: number;
  onStage: (stage: number) => void;
  paneHeight?: number | undefined;
}) {
  const { t } = useTranslation();
  const { design } = useDesignFigure();
  const flown = useFlownMotors(design, true);
  const { reason } = graphics3d();
  const small = useIsSmallScreen();
  if (reason) return <Graphics3dOffNotice reason={reason} />;
  return (
    // As tall as the 2D map. A phone's is shorter than its pane, since a finger on the canvas does not scroll past it.
    <div
      className="relative h-[62vh] min-h-96"
      style={small || paneHeight === undefined ? undefined : { height: planSize(Infinity, paneHeight) }}
    >
      <FlightPathPane
        flight={flight}
        pathResult={flight.result}
        design={design}
        {...flown}
        opening={{ view: 'landscape', tracked: stage, setTracked: onStage }}
        loading={<div className="grid h-full place-items-center text-sm text-ink-faint">{t('view.loading3d')}</div>}
      />
    </div>
  );
}
