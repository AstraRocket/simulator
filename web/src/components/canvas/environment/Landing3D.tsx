import type { ResultFlight } from '../../../services/flight/simulations';
import { Map3dFrame } from '../../common/map/Map3dFrame';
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
  const { design } = useDesignFigure();
  const flown = useFlownMotors(design, true);
  return (
    <Map3dFrame paneHeight={paneHeight}>
      {(loading) => (
        <FlightPathPane
          flight={flight}
          pathResult={flight.result}
          design={design}
          {...flown}
          opening={{ view: 'landscape', tracked: stage, setTracked: onStage }}
          loading={loading}
        />
      )}
    </Map3dFrame>
  );
}
